/**
 * The sound of something struck, worked out from how it vibrates (modal synthesis).
 *
 * A struck panel rings in hundreds of bending modes at once. Where it is struck decides how much
 * each mode rings, so every spot on a door sounds a little different. Each mode dies away at a
 * rate proportional to its pitch times the material's internal friction: wood loses its highs
 * almost at once, which is what makes it sound like wood rather than metal. What strikes it
 * matters too: a knuckle meets the door through soft skin and then hard bone, and the shorter that
 * contact, the brighter the knock.
 */
import { DOOR } from "./scene";

/** A small seeded random generator, so that the door's own irregularities stay the same. */
export const seededRandom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export interface Body {
  /** Metres. */
  width: number;
  height: number;
  /**
   * (π/2)·√(D/ρh) of the panel, in m²/s: its modes ring at stiffness·((m/width)² + (n/height)²).
   */
  stiffness: number;
  /** Internal friction (loss factor): each mode decays at π·f·loss per second. */
  loss: number;
  /** Damping that does not depend on pitch, per second: hinges, seals, standoffs. */
  mounting: number;
  /** A large panel radiates its low modes poorly; below this frequency they fade. */
  coincidence: number;
  /** The highest mode worth working out, in Hz. */
  top: number;
  /** How far its modes stray from the ideal panel's, as real material does. */
  irregularity: number;
  seed: number;
}

/**
 * The door: 54 mm solid core under the walnut veneer, 1 m by 2.7 m. Its first mode rings at about
 * 60 Hz, and it radiates well from about 530 Hz up. A hollow door would be lighter, thinner and
 * far less damped: higher, longer and boomier.
 */
export const DOOR_BODY: Body = {
  width: DOOR.width,
  height: DOOR.top,
  stiffness: 55,
  loss: 0.045,
  mounting: 6,
  coincidence: 530,
  top: 6000,
  irregularity: 0.04,
  seed: 7,
};

/** The bronze plate: 300 by 96 mm, 6 mm thick. Bronze hardly damps itself; its standoffs do. */
export const PLATE_BODY: Body = {
  width: 0.3,
  height: 0.096,
  stiffness: 10.2,
  loss: 0.003,
  mounting: 16,
  coincidence: 1,
  top: 9000,
  irregularity: 0.01,
  seed: 11,
};

export interface Mode {
  frequency: number;
  /** Time constant of its decay, in seconds. */
  decay: number;
  /** Its order across and up the panel; 0 for a part too small for the spot to matter. */
  m: number;
  n: number;
  /** How well it reaches the listener. */
  loudness: number;
}

const decayOf = (frequency: number, loss: number, mounting: number) => 1 / (Math.PI * frequency * loss + mounting);

/** The bending modes of a panel, up to `body.top`. */
export const bodyModes = (body: Body): Mode[] => {
  const random = seededRandom(body.seed);
  const modes: Mode[] = [];
  for (let m = 1; body.stiffness * (m / body.width) ** 2 < body.top; m++) {
    for (let n = 1; ; n++) {
      const ideal = body.stiffness * ((m / body.width) ** 2 + (n / body.height) ** 2);
      if (ideal > body.top) break;
      const frequency = ideal * (1 + (random() * 2 - 1) * body.irregularity);
      const ratio = frequency / body.coincidence;
      modes.push({
        frequency,
        decay: decayOf(frequency, body.loss, body.mounting),
        m,
        n,
        loudness: Math.max(0.15, ratio / Math.sqrt(1 + ratio * ratio)),
      });
    }
  }
  return modes;
};

/** The modes of a small part, such as the bolt of a lock, where the spot struck does not matter. */
export const partModes = (frequencies: number[], loss: number, mounting: number): Mode[] =>
  frequencies.map((frequency) => ({ frequency, decay: decayOf(frequency, loss, mounting), m: 0, n: 0, loudness: 1 }));

export interface Strike {
  /** Where, as a share of the body's width (from the left) and height (from the bottom). */
  across: number;
  up: number;
  /** 1 is an ordinary knock. */
  force: number;
  /** How long the skin over the knuckle, and then the bone, stay in contact, in ms. */
  skin: number;
  bone: number;
  /** The share of the blow the bone delivers: more for a hard rap, less for a soft one. */
  boneShare: number;
  /** 1 as built; a knock on another spot, by another knuckle, sounds a shade higher or lower. */
  tune: number;
}

/** A contact that builds up and lets go smoothly: a half sine, adding `area` to `pulse`. */
const halfSine = (pulse: Float64Array, start: number, samples: number, area: number) => {
  const length = Math.max(1, Math.round(samples));
  let total = 0;
  for (let k = 0; k < length; k++) total += Math.sin((Math.PI * (k + 0.5)) / length);
  for (let k = 0; k < length && start + k < pulse.length; k++) {
    pulse[start + k] += (area * Math.sin((Math.PI * (k + 0.5)) / length)) / total;
  }
};

/** The knuckle's force on the door over time: the skin gives first, then the bone lands. */
const knucklePulse = (rate: number, hit: Strike) => {
  // A harder blow is over sooner (Hertz contact: time goes as force to the -1/5).
  const squeeze = hit.force ** -0.2;
  const skin = (hit.skin / 1000) * rate * squeeze;
  const bone = (hit.bone / 1000) * rate * squeeze;
  const boneStart = Math.round(0.3 * skin);
  const pulse = new Float64Array(Math.ceil(Math.max(skin, boneStart + bone)) + 1);
  halfSine(pulse, 0, skin, 1 - hit.boneShare);
  halfSine(pulse, boneStart, bone, hit.boneShare);
  return pulse;
};

/** The sound of `modes` struck as `hit` describes, as samples at `rate`. */
export const strike = (rate: number, modes: Mode[], hit: Strike, seconds = 0.3) => {
  const length = Math.ceil(rate * seconds);
  const pulse = knucklePulse(rate, hit);
  const out = new Float32Array(length);
  for (const mode of modes) {
    const shape =
      mode.m > 0 ? Math.sin(mode.m * Math.PI * hit.across) * Math.sin(mode.n * Math.PI * hit.up) : 1;
    const amplitude = shape * mode.loudness * hit.force;
    const omega = (2 * Math.PI * mode.frequency * hit.tune) / rate;
    if (Math.abs(amplitude) < 1e-3 || omega > 0.9 * Math.PI) continue;
    // Each mode is a resonator pushed by the knuckle for as long as they touch, then left to
    // ring down: y[i] = 2r·cos(ω)·y[i-1] - r²·y[i-2] + a·(x[i] - r·cos(ω)·x[i-1]). Its response
    // to a single sample is exactly a decaying cosine, a·r^i·cos(iω).
    const r = Math.exp(-1 / (mode.decay * rate));
    const c = 2 * r * Math.cos(omega);
    const rr = r * r;
    const back = r * Math.cos(omega);
    const end = Math.min(length, Math.ceil(9 * mode.decay * rate) + pulse.length);
    const touching = Math.min(end, pulse.length + 1);
    let previous = 0;
    let current = 0;
    for (let i = 0; i < touching; i++) {
      const push = (pulse[i] ?? 0) - back * (i > 0 ? pulse[i - 1] : 0);
      const next = c * current - rr * previous + amplitude * push;
      out[i] += next;
      previous = current;
      current = next;
    }
    for (let i = touching; i < end; i++) {
      const next = c * current - rr * previous;
      out[i] += next;
      previous = current;
      current = next;
    }
  }
  return out;
};

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * A knock by a real hand near (`across`, `up`) on `body`: never quite the same spot, force or
 * knuckle twice, so no two knocks sound alike.
 */
export const knuckle = (body: Body, across: number, up: number, random: () => number = Math.random): Strike => {
  // Roughly bell-shaped, from -1.5 to 1.5.
  const wobble = () => random() + random() + random() - 1.5;
  const force = Math.exp(0.2 * wobble());
  return {
    across: clamp(across + (0.02 * wobble()) / body.width, 0.01, 0.99),
    up: clamp(up + (0.02 * wobble()) / body.height, 0.01, 0.99),
    force,
    skin: 1.6 + 0.9 * random(),
    bone: 0.3 + 0.3 * random(),
    boneShare: clamp(0.3 + 0.3 * random() + 0.3 * (force - 1), 0.15, 0.8),
    tune: 1 + 0.025 * wobble(),
  };
};

/** An ordinary knock at the middle of the door, the yardstick for loudness. */
export const REFERENCE: Strike = { across: 0.5, up: 0.6, force: 1, skin: 2, bone: 0.45, boneShare: 0.45, tune: 1 };

export const peakOf = (samples: Float32Array) => samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);
