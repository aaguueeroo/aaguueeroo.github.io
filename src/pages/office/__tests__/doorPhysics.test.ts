import { describe, expect, it } from "vitest";
import { advance, catchForce, DoorState, hold, release, releaseTarget, shut, swingTo } from "../doorPhysics";

const FRAME = 1 / 60;

/** Runs the door frame by frame until it rests, recording where it was. */
const settle = (start: DoorState, seconds = 4) => {
  let state = start;
  const trace: DoorState[] = [state];
  for (let t = 0; t < seconds && state.control.kind !== "rest"; t += FRAME) {
    state = advance(state, FRAME);
    trace.push(state);
  }
  return { state, trace };
};

const at = (position: number, velocity = 0): DoorState => ({ position, velocity, control: { kind: "rest" } });

/** The first frame at which the door touches `end`. */
const contact = (trace: DoorState[], end: number) => trace.findIndex((state) => Math.abs(state.position - end) < 0.002);

describe("door physics", () => {
  it("always ends shut or open once let go, wherever and however fast it was going", () => {
    for (let position = 0; position <= 1; position += 0.05) {
      for (const velocity of [-3, -1, -0.2, 0, 0.2, 1, 3]) {
        const { state } = settle(release(at(position, velocity)));
        expect(state.control.kind).toBe("rest");
        expect([0, 1]).toContain(state.position);
      }
    }
  });

  it("ends on the side the door was heading for", () => {
    expect(releaseTarget(0.4, 0)).toBe(0);
    expect(releaseTarget(0.55, 0)).toBe(1);
    expect(releaseTarget(0.3, 1.5)).toBe(1);
    expect(releaseTarget(0.7, -1.5)).toBe(0);
    expect(settle(release(at(0.3, 1.5))).state.position).toBe(1);
  });

  it("never pauses on its way: it keeps moving towards the side it chose until it meets it", () => {
    for (const start of [0.2, 0.45, 0.5, 0.8]) {
      const { trace } = settle(release(at(start)));
      const before = trace.slice(4, contact(trace, trace[trace.length - 1].position));
      for (const state of before) expect(Math.abs(state.velocity)).toBeGreaterThan(0.05);
    }
  });

  it("swings open in about a second and lands softly on its stop", () => {
    const { trace } = settle(swingTo(shut(), 1));
    const landed = contact(trace, 1);
    expect(landed * FRAME).toBeGreaterThan(0.7);
    expect(landed * FRAME).toBeLessThan(1.1);
    expect(Math.abs(trace[landed - 1].velocity)).toBeLessThan(0.6);
    // It starts slowly, as a heavy door does, rather than jumping away.
    expect(trace[3].position).toBeLessThan(0.02);
  });

  it("rebounds a little from the rubber stop, and hardly at all from the frame when shut", () => {
    const opened = settle(swingTo(shut(), 1)).trace;
    const rebound = 1 - Math.min(...opened.slice(contact(opened, 1)).map((state) => state.position));
    expect(rebound).toBeGreaterThan(0.003);
    expect(rebound).toBeLessThan(0.03);

    const closed = settle(swingTo({ ...shut(), position: 1 }, 0)).trace;
    const latched = contact(closed, 0);
    expect(Math.abs(closed[latched - 1].velocity)).toBeGreaterThan(0.5);
    expect(Math.max(...closed.slice(latched).map((state) => state.position))).toBeLessThan(0.003);
  });

  it("follows the hand while held, with no hurry to finish", () => {
    let state = hold(shut(), 0.5);
    state = advance(state, 0.4);
    expect(state.position).toBeCloseTo(0.5, 2);
    state = advance(state, 2);
    expect(state.position).toBeCloseTo(0.5, 2);
  });

  it("sticks to its latch until pushed past it, then gives", () => {
    expect(advance(hold(shut(), 0.04), 0.5).position).toBeLessThan(0.015);
    expect(advance(hold(shut(), 0.14), 0.5).position).toBeGreaterThan(0.1);
  });

  it("is drawn in by the catch in the last few degrees", () => {
    expect(advance(hold(at(0.9), 0.96), 0.5).position).toBeGreaterThan(0.98);
    expect(catchForce(0.99)).toBeGreaterThan(0);
    expect(catchForce(0.01)).toBeLessThan(0);
    expect(Math.abs(catchForce(0.5))).toBeLessThan(0.01);
  });

  it("can be caught while it swings", () => {
    const swinging = advance(swingTo(shut(), 1), 0.4);
    const caught = advance(hold(swinging), 0.3);
    expect(caught.position).toBeCloseTo(swinging.position, 1);
    expect(Math.abs(caught.velocity)).toBeLessThan(0.05);
  });
});
