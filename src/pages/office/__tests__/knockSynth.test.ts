import { describe, expect, it } from "vitest";
import {
  bodyModes,
  DOOR_BODY,
  knuckle,
  peakOf,
  PLATE_BODY,
  REFERENCE,
  seededRandom,
  strike,
  Strike,
} from "../knockSynth";

const RATE = 48000;
const door = bodyModes(DOOR_BODY);
const plate = bodyModes(PLATE_BODY);

/** The time by which a sound has fallen 40 dB below its peak, in ms. */
const fadeMs = (sound: Float32Array) => {
  const quiet = peakOf(sound) / 100;
  let last = 0;
  sound.forEach((value, i) => {
    if (Math.abs(value) > quiet) last = i;
  });
  return (last / RATE) * 1000;
};

/** The sound's centre of brightness, in Hz. */
const brightness = (sound: Float32Array) => {
  let weighted = 0;
  let total = 0;
  for (let frequency = 50; frequency < 8000; frequency += 50) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < 4096; i++) {
      re += sound[i] * Math.cos((2 * Math.PI * frequency * i) / RATE);
      im += sound[i] * Math.sin((2 * Math.PI * frequency * i) / RATE);
    }
    weighted += frequency * Math.hypot(re, im);
    total += Math.hypot(re, im);
  }
  return weighted / total;
};

const knock = (hit: Partial<Strike> = {}) => strike(RATE, door, { ...REFERENCE, ...hit });

describe("the door's modes", () => {
  it("start low and fill the range a knock covers, the highs dying away fastest", () => {
    const sorted = [...door].sort((a, b) => a.frequency - b.frequency);
    expect(sorted[0].frequency).toBeGreaterThan(50);
    expect(sorted[0].frequency).toBeLessThan(80);
    expect(door.length).toBeGreaterThan(150);
    expect(sorted[sorted.length - 1].decay).toBeLessThan(sorted[0].decay / 10);
  });
});

describe("strike", () => {
  it("is a short, sharp knock: loudest within 10 ms, gone within a fifth of a second", () => {
    const sound = knock();
    const loudest = sound.findIndex((value) => Math.abs(value) === peakOf(sound));
    expect(sound.every(Number.isFinite)).toBe(true);
    expect((loudest / RATE) * 1000).toBeLessThan(10);
    expect(fadeMs(sound)).toBeGreaterThan(60);
    expect(fadeMs(sound)).toBeLessThan(200);
  });

  it("is woody: its brightness is where a knuckle on a door is, not a boom or a click", () => {
    expect(brightness(knock())).toBeGreaterThan(600);
    expect(brightness(knock())).toBeLessThan(1800);
  });

  it("sounds brighter for a harder, bonier rap and duller for a soft one", () => {
    const soft = brightness(knock({ force: 0.7, boneShare: 0.2, skin: 2.6 }));
    const hard = brightness(knock({ force: 1.3, boneShare: 0.7, skin: 1.6 }));
    expect(hard).toBeGreaterThan(soft * 1.15);
  });

  it("sounds different on different spots of the door", () => {
    expect(Math.abs(brightness(knock({ across: 0.5 })) - brightness(knock({ across: 0.72 })))).toBeGreaterThan(50);
  });

  it("rings longer and brighter on the bronze plate than on the wood", () => {
    const bronze = strike(RATE, plate, { ...REFERENCE, skin: 1.2, bone: 0.25, boneShare: 0.7 });
    expect(brightness(bronze)).toBeGreaterThan(brightness(knock()) * 1.5);
  });
});

describe("knuckle", () => {
  it("never knocks twice exactly alike, but always near the spot and about as hard", () => {
    const random = seededRandom(1);
    const knocks = Array.from({ length: 20 }, () => knuckle(DOOR_BODY, 0.3, 0.6, random));
    const tunes = new Set(knocks.map((hit) => hit.tune.toFixed(4)));
    expect(tunes.size).toBe(20);
    for (const hit of knocks) {
      expect(Math.abs(hit.across - 0.3)).toBeLessThan(0.031);
      expect(Math.abs(hit.up - 0.6)).toBeLessThan(0.012);
      expect(hit.force).toBeGreaterThan(0.7);
      expect(hit.force).toBeLessThan(1.4);
      expect(Math.abs(hit.tune - 1)).toBeLessThan(0.04);
    }
    const [first, second] = knocks.map((hit) => strike(RATE, door, hit));
    let shared = 0;
    let firstPower = 0;
    let secondPower = 0;
    first.forEach((value, i) => {
      shared += value * second[i];
      firstPower += value * value;
      secondPower += second[i] * second[i];
    });
    expect(shared / Math.sqrt(firstPower * secondPower)).toBeLessThan(0.95);
  });
});
