import { describe, expect, it } from "vitest";
import { doorFrame } from "../doorMotion";
import { sceneGeometry } from "../scene";

const desktop = sceneGeometry(1440, 900);

describe("doorFrame", () => {
  it("starts with a closed door, the visitor outside and the hint showing", () => {
    expect(doorFrame(0, desktop)).toMatchObject({
      angle: 0,
      stepIn: 0,
      roomScale: 1,
      hintOpacity: 1,
      doorOpacity: 1,
      doorVisibility: "visible",
      shade: 0,
      daylight: 0,
    });
  });

  it("ends with the door against its stop, out of sight, and the visitor inside", () => {
    const open = doorFrame(1, desktop);
    expect(open.angle).toBe(100);
    expect(open.stepIn).toBeCloseTo(desktop.stepIn * desktop.metre);
    expect(open.roomScale).toBeGreaterThan(1.1);
    expect(open.doorVisibility).toBe("hidden");
    expect(open.hintOpacity).toBe(0);
    expect(open.roomGlare).toBe(0);
  });

  it("swings first and only then walks in", () => {
    expect(doorFrame(0.05, desktop).angle).toBe(5);
    expect(doorFrame(0.5, desktop).stepIn).toBe(0);
    expect(doorFrame(0.75, desktop).stepIn).toBeGreaterThan(0);
  });

  it("darkens as it turns from the corridor light, then catches the window's daylight", () => {
    expect(doorFrame(0.4, desktop).shade).toBeGreaterThan(0.05);
    expect(doorFrame(0.4, desktop).falloff).toBeGreaterThan(0);
    expect(doorFrame(0.15, desktop).daylight).toBe(0);
    expect(doorFrame(0.9, desktop).daylight).toBeGreaterThan(0.7);
  });

  it("slides the lamp's streak across the plate towards the hinge, until it slips off", () => {
    const shutPlate = doorFrame(0, desktop).plateGlint;
    const turned = doorFrame(0.1, desktop).plateGlint;
    expect(shutPlate.opacity).toBeGreaterThan(0.3);
    expect(turned.x).toBeLessThan(shutPlate.x);
    expect(doorFrame(0.5, desktop).plateGlint.opacity).toBe(0);
  });

  it("only cross-fades when motion is reduced", () => {
    for (const progress of [0, 0.5, 1]) {
      expect(doorFrame(progress, desktop, true)).toMatchObject({ angle: 0, stepIn: 0, roomScale: 1 });
    }
    expect(doorFrame(1, desktop, true).doorOpacity).toBe(0);
  });

  it("stays in range when pushed past either end", () => {
    expect(doorFrame(-0.2, desktop)).toEqual(doorFrame(0, desktop));
    expect(doorFrame(1.3, desktop)).toEqual(doorFrame(1, desktop));
  });
});
