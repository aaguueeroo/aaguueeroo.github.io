import { describe, expect, it } from "vitest";
import {
  createKnockCount,
  KNOCK_GAP_MS,
  knockRattle,
  RATTLE_ANGLE,
  RATTLE_MS,
  RATTLE_SPAN_MS,
  rattleSize,
} from "../knocking";

describe("createKnockCount", () => {
  it("counts knocks in a row", () => {
    const count = createKnockCount();
    expect([0, 250, 500, 700].map((time) => count.knock(time))).toEqual([1, 2, 3, 4]);
  });

  it("starts a new series after a long pause", () => {
    const count = createKnockCount();
    count.knock(0);
    count.knock(300);
    expect(count.knock(300 + KNOCK_GAP_MS + 1)).toBe(1);
  });

  it("starts again once reset", () => {
    const count = createKnockCount();
    count.knock(0);
    count.knock(200);
    count.reset();
    expect(count.knock(400)).toBe(1);
  });
});

describe("knockRattle", () => {
  it("pushes the door back once, quickly, and lets it settle without a wobble", () => {
    const knock = { time: 1000, size: RATTLE_ANGLE };
    expect(knockRattle([knock], 1000)).toBe(0);
    expect(knockRattle([knock], 1000 + RATTLE_MS)).toBeCloseTo(RATTLE_ANGLE, 6);

    const after = Array.from({ length: 200 }, (_, i) => knockRattle([knock], 1000 + i));
    expect(Math.min(...after)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...after)).toBeCloseTo(RATTLE_ANGLE, 3);
    expect(knockRattle([knock], 1000 + RATTLE_SPAN_MS)).toBeLessThan(0.01 * RATTLE_ANGLE);
  });

  it("adds up quick knocks", () => {
    const knocks = [
      { time: 0, size: 0.2 },
      { time: 10, size: 0.2 },
    ];
    expect(knockRattle(knocks, 25)).toBeGreaterThan(knockRattle([knocks[0]], 25));
  });

  it("gives most near the latch and little near the hinges", () => {
    expect(rattleSize(1)).toBeCloseTo(RATTLE_ANGLE);
    expect(rattleSize(0)).toBeLessThan(0.4 * RATTLE_ANGLE);
    expect(rattleSize(2)).toBe(rattleSize(1));
  });
});
