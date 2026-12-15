/**
 * The door's sounds, worked out on the spot with Web Audio from how the door and its fittings
 * vibrate (see knockSynth.ts): nothing to download, and no two knocks alike. A hard-walled
 * corridor adds its short reverberation.
 *
 * Browsers only let a page make sound after the visitor has done something, so the sounds start
 * with the first knock, inside the click that made it.
 */
import {
  bodyModes,
  DOOR_BODY,
  knuckle,
  Mode,
  partModes,
  peakOf,
  PLATE_BODY,
  REFERENCE,
  Strike,
  strike,
} from "./knockSynth";
import { DOOR } from "./scene";

/** A spot as a share of the width (from the left) and of the height (from the bottom). */
export interface Spot {
  across: number;
  up: number;
}

export interface Knock extends Spot {
  /** Where the visitor hears it, from -1 (left) to 1 (right). */
  pan: number;
  /** The spot on the bronze plate, when the knock lands on it. */
  plate?: Spot;
}

export interface DoorSounds {
  /** `across` and `up` are shares of the visible door, from 0.45 m up to the ceiling. */
  knock(knock: Knock): void;
  /** The handle turning and the bolt leaving the strike, before the door swings. */
  latch(): void;
  /** The push of air as the heavy door swings away. */
  swing(): void;
  dispose(): void;
}

/** Scheduling a hair ahead keeps the start of each sound clean. */
const AHEAD = 0.004;
/** The peak of an ordinary knock in the middle of the door. */
const KNOCK_LEVEL = 0.7;
/** No sound goes above this, however hard or wherever the knock. */
const CEILING = 0.9;

/** The lock's parts are small steel pieces: bright, short clicks. */
const LOCK_SPRING = partModes([2900, 4700, 6800, 9100], 0.004, 90);
const LOCK_BOLT = partModes([2100, 3500, 5600, 7900], 0.004, 60);
const METAL_TAP: Strike = { ...REFERENCE, skin: 0.2, bone: 0.08, boneShare: 0.8 };
/** The latch is at the free edge, 1.05 m up. */
const LATCH_SPOT = { across: 0.97, up: 1.05 / DOOR.top };

const silent: DoorSounds = { knock() {}, latch() {}, swing() {}, dispose() {} };

/** From a share of the visible door to a share of the whole door, which starts at the floor. */
const doorHeight = (up: number) => (DOOR.bottom + up * (DOOR.top - DOOR.bottom)) / DOOR.top;

/** Adds `sound` into `into` from sample `start`, `gain` times as loud. */
const mix = (into: Float32Array, sound: Float32Array, start: number, gain: number) => {
  for (let i = 0; i < sound.length && start + i < into.length; i++) into[start + i] += sound[i] * gain;
};

/**
 * Everything about the sounds that can be worked out before the first knock, for one sample rate:
 * the door's modes, how loud each kind of sound comes out, the corridor's echo and some noise.
 * Ready in advance, the first knock sounds as promptly as the rest.
 */
const prepare = (() => {
  let ready: ReturnType<typeof work> | undefined;
  const work = (rate: number) => {
    const door = bodyModes(DOOR_BODY);
    const scale = (modes: Mode[], hit: Strike, level: number) => level / peakOf(strike(rate, modes, hit));
    // A corridor with hard walls and a stone floor: dense reflections that die out in about
    // 0.7 s, losing their highs as they go.
    const corridor = [0, 1].map(() => {
      const echo = new Float32Array(Math.floor(rate * 0.9));
      const fade = Math.exp(-1 / (0.1 * rate));
      const darken = Math.exp(-1 / (0.25 * rate));
      let level = 1;
      let brightness = 0.5;
      let soft = 0;
      for (let i = 0; i < echo.length; i++) {
        soft += (Math.random() * 2 - 1 - soft) * (brightness + 0.08);
        echo[i] = soft * level * Math.min(1, i / (0.004 * rate));
        level *= fade;
        brightness *= darken;
      }
      return echo;
    });
    // One second of white noise, for the air the door pushes.
    const noise = Float32Array.from({ length: rate }, () => Math.random() * 2 - 1);
    return {
      rate,
      door,
      plate: bodyModes(PLATE_BODY),
      knockScale: scale(door, REFERENCE, KNOCK_LEVEL),
      springScale: scale(LOCK_SPRING, METAL_TAP, 0.2),
      boltScale: scale(LOCK_BOLT, METAL_TAP, 0.3),
      corridor,
      noise,
    };
  };
  return (rate: number) => {
    if (ready?.rate !== rate) ready = work(rate);
    return ready;
  };
})();

/** Gets the sounds ready while the page is idle, so that the first knock is not kept waiting. */
export const prepareDoorSounds = () => {
  prepare(48000);
};

/** The sounds, played into any audio context: a live one, or an offline one to check them. */
export const createDoorEngine = (context: BaseAudioContext) => {
  const rate = context.sampleRate;
  const { door, plate, knockScale, springScale, boltScale, corridor, noise: noiseSamples } = prepare(rate);

  const buffer = (channels: Float32Array[]) => {
    const made = context.createBuffer(channels.length, channels[0].length, rate);
    channels.forEach((samples, channel) => made.getChannelData(channel).set(samples));
    return made;
  };

  // A plain level, not a compressor: a compressor starts from silence and would swallow the
  // first knock, the one that wakes the sound.
  const dry = context.createGain();
  dry.gain.value = 0.85;
  dry.connect(context.destination);
  const room = context.createConvolver();
  room.buffer = buffer(corridor);
  const wet = context.createGain();
  wet.gain.value = 0.16;
  room.connect(wet).connect(context.destination);

  const noise = buffer([noiseSamples]);

  /**
   * Sends `output` to the listener, placed left or right, dry and into the corridor, and lets go
   * of it once `source` has finished.
   */
  const route = (output: AudioNode, source: AudioScheduledSourceNode, pan: number) => {
    const panner = context.createStereoPanner?.();
    const end = panner ? output.connect(panner) : output;
    if (panner) panner.pan.value = Math.min(1, Math.max(-1, pan));
    end.connect(dry);
    end.connect(room);
    source.onended = () => {
      output.disconnect();
      panner?.disconnect();
    };
  };

  /** Plays worked-out samples `gain` times louder, but never above the ceiling. */
  const play = (samples: Float32Array, pan: number, delay: number, gain: number) => {
    const source = context.createBufferSource();
    source.buffer = buffer([samples]);
    const level = context.createGain();
    level.gain.value = Math.min(gain, CEILING / (peakOf(samples) || 1));
    source.connect(level);
    route(level, source, pan);
    source.start(context.currentTime + AHEAD + delay);
  };

  return {
    context,

    knock({ across, up, pan, plate: onPlate }: Knock, delay = 0) {
      const spot = { across, up: doorHeight(up) };
      if (!onPlate) {
        play(strike(rate, door, knuckle(DOOR_BODY, spot.across, spot.up)), pan, delay, knockScale);
        return;
      }
      // On the plate the knuckle meets hard metal: a shorter, brighter contact. The plate rings
      // faintly, and the blow goes on through its standoffs into the door, dulled.
      const hit = knuckle(PLATE_BODY, onPlate.across, onPlate.up);
      const metal: Strike = {
        ...hit,
        skin: hit.skin * 0.6,
        bone: hit.bone * 0.5,
        boneShare: Math.min(0.9, hit.boneShare + 0.2),
      };
      const sound = new Float32Array(Math.ceil(rate * 0.4));
      mix(sound, strike(rate, plate, metal, 0.4), 0, 1);
      mix(sound, strike(rate, door, { ...knuckle(DOOR_BODY, spot.across, spot.up), boneShare: 0.1 }), 0, 0.55);
      play(sound, pan, delay, knockScale);
    },

    latch(delay = 0) {
      // The handle turns and its spring clicks inside the lock; then the bolt clears the strike
      // and the door comes off its seals.
      const sound = new Float32Array(Math.ceil(rate * 0.4));
      const bolt = Math.round(0.075 * rate);
      mix(sound, strike(rate, LOCK_SPRING, { ...METAL_TAP, tune: 1 + (Math.random() - 0.5) * 0.04 }, 0.1), 0, springScale);
      mix(sound, strike(rate, LOCK_BOLT, { ...METAL_TAP, tune: 1 + (Math.random() - 0.5) * 0.04 }, 0.1), bolt, boltScale);
      const release: Strike = { ...REFERENCE, ...LATCH_SPOT, force: 0.35, skin: 5, bone: 1, boneShare: 0.1 };
      mix(sound, strike(rate, door, release), bolt + Math.round(0.004 * rate), knockScale);
      // The lock is at the free edge, off to the right.
      play(sound, 0.55, delay, 1);
    },

    swing(delay = 0) {
      const at = context.currentTime + AHEAD + delay;
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = 0.5;
      filter.frequency.setValueAtTime(220, at);
      filter.frequency.linearRampToValueAtTime(520, at + 0.35);
      filter.frequency.setTargetAtTime(200, at + 0.35, 0.3);
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(0.6, at + 0.35);
      envelope.gain.setTargetAtTime(0, at + 0.35, 0.25);
      source.connect(filter).connect(envelope);
      route(envelope, source, 0.3);
      source.start(at, Math.random() * 0.5);
      source.stop(at + 1.6);
    },
  };
};

type Engine = ReturnType<typeof createDoorEngine>;

/**
 * The door's sounds for this page. They wake on the first knock, which has to be called from
 * the visitor's click or tap; the latch and the swing only sound once a knock has woken them.
 */
export const createDoorSounds = (): DoorSounds => {
  const Context =
    typeof window === "undefined"
      ? undefined
      : window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return silent;

  let engine: Engine | undefined;
  const live = () => {
    const context = engine?.context as AudioContext | undefined;
    if (context?.state === "suspended") void context.resume();
    return engine;
  };

  return {
    knock(knock) {
      if (!engine) {
        try {
          engine = createDoorEngine(new Context());
        } catch {
          return;
        }
      }
      live()?.knock(knock);
    },
    latch() {
      live()?.latch();
    },
    swing() {
      live()?.swing();
    },
    dispose() {
      void (engine?.context as AudioContext | undefined)?.close();
      engine = undefined;
    },
  };
};
