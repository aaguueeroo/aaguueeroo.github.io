import { describe, expect, it } from "vitest";
import { createWheelGesture, IDLE_MS, isNotched } from "../wheelGesture";

const run = (deltas: number[], { every = 16, notched = false } = {}) => {
  const gesture = createWheelGesture();
  return deltas.map((delta, index) => gesture.feed({ delta, time: 1000 + index * every, notched }).kind);
};

describe("wheel gestures", () => {
  it("tells notched wheels from trackpads", () => {
    expect(isNotched({ deltaMode: 1, deltaY: 3 })).toBe(true);
    expect(isNotched({ deltaMode: 0, deltaY: 100, wheelDeltaY: -120 })).toBe(true);
    expect(isNotched({ deltaMode: 0, deltaY: 40, wheelDeltaY: -120 })).toBe(false);
    expect(isNotched({ deltaMode: 0, deltaY: 7, wheelDeltaY: -21 })).toBe(false);
  });

  it("pushes the door at every notch of a wheel", () => {
    expect(run([100, 100], { every: 60, notched: true })).toEqual(["push", "push"]);
  });

  it("holds the door for as long as a trackpad keeps scrolling, however slowly", () => {
    expect(run([2, 3, 2, 4, 3, 2, 3, 5, 4, 3])).toEqual([
      "grab",
      ...Array(9).fill("move"),
    ]);
  });

  it("lets go once the fingers have lifted and only momentum is left, then ignores it", () => {
    const swipe = [4, 9, 16, 22, 24];
    const momentum = [22, 20, 18.2, 16.5, 15, 13.6, 12.4];
    const actions = run([...swipe, ...momentum]);
    expect(actions.slice(0, 5)).toEqual(["grab", "move", "move", "move", "move"]);
    const released = actions.indexOf("release");
    expect(released).toBeGreaterThan(5);
    expect(released).toBeLessThanOrEqual(8);
    expect(actions.slice(released + 1).every((action) => action === "ignore")).toBe(true);
  });

  it("takes hold again when the visitor scrolls during the momentum", () => {
    const gesture = createWheelGesture();
    const steps = [4, 9, 16, 22, 24, 22, 20, 18.2, 16.5, 15];
    let time = 0;
    for (const delta of steps) gesture.feed({ delta, time: (time += 16), notched: false });
    expect(gesture.feed({ delta: -6, time: (time += 16), notched: false }).kind).toBe("grab");
  });

  it("keeps holding when a scroll turns back, and lets go after a pause", () => {
    const gesture = createWheelGesture();
    gesture.feed({ delta: 5, time: 0, notched: false });
    expect(gesture.feed({ delta: -5, time: 16, notched: false }).kind).toBe("move");
    expect(gesture.idle().kind).toBe("release");
    expect(gesture.feed({ delta: 5, time: 16 + IDLE_MS + 1, notched: false }).kind).toBe("grab");
  });
});
