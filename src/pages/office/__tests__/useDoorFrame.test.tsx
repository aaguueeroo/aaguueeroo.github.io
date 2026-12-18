import { act, renderHook } from "@testing-library/react";
import { motionValue } from "framer-motion";
import { describe, expect, it } from "vitest";
import { doorFrame } from "../doorMotion";
import { sceneGeometry } from "../scene";
import { SURFACE_LIGHT, useDoorFrame } from "../useDoorFrame";

const geometry = sceneGeometry(1512, 945);

describe("useDoorFrame", () => {
  it("turns and shades the door as it swings", () => {
    const progress = motionValue(0);
    const { result } = renderHook(() => useDoorFrame(progress, geometry, false));
    act(() => progress.set(0.4));
    const expected = doorFrame(0.4, geometry);
    expect(result.current.angle.get()).toBeCloseTo(expected.angle);
    expect(result.current.shade.get()).toBeCloseTo(expected.shade);
    expect(result.current.roomScale.get()).toBeCloseTo(expected.roomScale);
  });

  it("keeps the light within the surface as it is on the shut door", () => {
    const progress = motionValue(0);
    const { result } = renderHook(() => useDoorFrame(progress, geometry, false));
    const shut = Object.fromEntries(SURFACE_LIGHT.map((key) => [key, result.current[key].get()]));
    for (const value of [0.2, 0.4, 0.7]) {
      act(() => progress.set(value));
      for (const key of SURFACE_LIGHT) expect(result.current[key].get()).toBe(shut[key]);
    }
    const closed = doorFrame(0, geometry);
    expect(shut.leavesA).toBeCloseTo(closed.leavesA);
    expect(shut.sheenOpacity).toBeCloseTo(closed.sheen.opacity);
  });

  it("starts with the shut door's surface light even when the door is already open", () => {
    const progress = motionValue(1);
    const { result } = renderHook(() => useDoorFrame(progress, geometry, false));
    expect(result.current.sheenOpacity.get()).toBeCloseTo(doorFrame(0, geometry).sheen.opacity);
    expect(result.current.angle.get()).toBeCloseTo(doorFrame(1, geometry).angle);
  });
});
