import { describe, expect, it } from "vitest";
import { CORRIDOR_LIGHT, DOOR, OPEN_ANGLE, pointOnDoor, reflection, sceneGeometry } from "../scene";

const SCREENS = [
  [390, 844],
  [360, 640],
  [844, 390],
  [820, 1180],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1080],
];

/** Where a point of the scene lands on screen, in pixels from the middle. */
const project = (point: number[], width: number, height: number, walked = 0) => {
  const { metre, eyeDistance } = sceneGeometry(width, height);
  const depth = eyeDistance - walked - point[2];
  return { x: (point[0] * eyeDistance * metre) / depth, y: (point[1] * eyeDistance * metre) / depth, depth };
};

describe("scene geometry", () => {
  it("stands the visitor at a natural distance from the door, with a natural field of view", () => {
    for (const [width, height] of SCREENS) {
      const { eyeDistance, perspective } = sceneGeometry(width, height);
      expect(eyeDistance).toBeGreaterThan(0.45);
      expect(eyeDistance).toBeLessThan(1);
      const diagonal = 2 * Math.atan(Math.hypot(width, height) / 2 / perspective) * (180 / Math.PI);
      expect(diagonal).toBeCloseTo(70, 0);
    }
  });

  it("fills the screen with the closed door, its edges and pull out of sight", () => {
    for (const [width, height] of SCREENS) {
      const { metre } = sceneGeometry(width, height);
      // The pull's base, 4.4 cm from its centre line, sits 6 cm from the door's free edge.
      expect((0.44 - 0.016) * metre).toBeGreaterThan(width / 2);
      expect((DOOR.top - DOOR.eye) * metre).toBeGreaterThan(height / 2);
      expect((DOOR.eye - DOOR.bottom) * metre).toBeGreaterThan(height / 2);
    }
  });

  it("gives the nameplate a third of a computer screen and most of a phone's", () => {
    expect((0.3 * sceneGeometry(1440, 900).metre) / 1440).toBeCloseTo(0.39, 2);
    expect((0.3 * sceneGeometry(390, 844).metre) / 390).toBeGreaterThan(0.7);
  });

  it("walks in until the open door has left the screen, without walking through it", () => {
    for (const [width, height] of SCREENS) {
      const { stepIn, eyeDistance } = sceneGeometry(width, height);
      const freeEdge = project(pointOnDoor(OPEN_ANGLE, DOOR.width, 0), width, height, stepIn);
      expect(freeEdge.x).toBeLessThan(-width / 2 + 2);
      const hinge = project(pointOnDoor(OPEN_ANGLE, 0, 0), width, height, stepIn);
      expect(hinge.depth).toBeGreaterThan(0);
      expect(stepIn).toBeLessThan(eyeDistance);
    }
  });

  it("mirrors the corridor lamp above the screen, sliding towards the hinge as the door opens", () => {
    const { eyeDistance } = sceneGeometry(1440, 900);
    const shutDoor = reflection(0, CORRIDOR_LIGHT, eyeDistance)!;
    expect(shutDoor.up).toBeGreaterThan(0.3);
    expect(shutDoor.across).toBeCloseTo(0.55, 1);
    const turned = reflection(20, CORRIDOR_LIGHT, eyeDistance)!;
    expect(turned.across).toBeLessThan(shutDoor.across - 0.1);
  });
});
