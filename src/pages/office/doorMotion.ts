import {
  CORRIDOR_LIGHT,
  DOOR,
  fresnel,
  irradiance,
  NAMEPLATE,
  OPEN_ANGLE,
  reflection,
  ROOM_DEPTH,
  SceneGeometry,
  sightAcross,
  WINDOW_LIGHT,
} from "./scene";

/** How the entrance looks when the door has swung `progress` of the way, from 0 (shut) to 1 (open). */
export interface DoorFrame {
  /** Degrees the door has swung away on its left hinges. */
  angle: number;
  /** How far the visitor has walked in, in pixels towards the room. */
  stepIn: number;
  /** The room is a flat picture behind the doorway, so walking in enlarges it. Never below 1. */
  roomScale: number;
  /** The bright room as seen from the dim corridor, before the eyes adjust. */
  roomGlare: number;
  /** The dim corridor darkens the edges of the view; inside the office it lifts. */
  vignette: number;
  hintOpacity: number;
  doorOpacity: number;
  /** Hidden once it has swung out of sight, so the browser stops drawing it. */
  doorVisibility: "visible" | "hidden";
  /** Darkness on the door as it turns away from the corridor light, and more of it far from it. */
  shade: number;
  falloff: number;
  /** Daylight from the office window on the door, once it has swung into the room. */
  daylight: number;
  /** Book-matched leaves catch the light differently, every other one, and swap as the door turns. */
  leavesA: number;
  leavesB: number;
  /** The corridor light and the window reflected in the varnish, in pixels on the door. */
  sheen: Glint;
  windowSheen: Glint;
  /** The same lights as bright streaks across the brushed nameplate, in pixels on the plate. */
  plateGlint: Glint;
  plateWindowGlint: Glint;
}

export interface Glint {
  x: number;
  y: number;
  opacity: number;
}

const clamp = (value: number, min = 0, max = 1): number => Math.min(max, Math.max(min, value));

/** Progress of one stage of the motion, eased in and out, from 0 to 1. */
const stage = (progress: number, from: number, to: number): number => {
  const t = clamp((progress - from) / (to - from));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

const HIDDEN: Glint = { x: 0, y: 0, opacity: 0 };

/** Corridor light on the door relative to when it is shut, near the hinge and near the handle. */
const corridorLight = (angle: number) => {
  const at = (across: number) =>
    irradiance(angle, across, 0.3, CORRIDOR_LIGHT) / irradiance(0, across, 0.3, CORRIDOR_LIGHT);
  return { hinge: at(0.2), handle: at(0.8) };
};

/** A reflection in the varnish: centred on the mirror image of the light, stronger at grazing angles. */
const varnishGlint = (angle: number, geometry: SceneGeometry, light: typeof CORRIDOR_LIGHT, strength: number) => {
  const seen = reflection(angle, light, geometry.eyeDistance);
  if (!seen) return HIDDEN;
  return {
    x: seen.across * geometry.metre,
    y: (DOOR.top - DOOR.eye - seen.up) * geometry.metre,
    opacity: clamp((strength * fresnel(seen.facing)) / 0.04),
  };
};

/**
 * Brushed metal stretches a reflection along its grain: the plate is brushed lengthwise, so a
 * light shows as an upright streak where its mirror image lies across the plate.
 */
const plateGlint = (angle: number, geometry: SceneGeometry, light: typeof CORRIDOR_LIGHT, strength: number) => {
  const seen = reflection(angle, light, geometry.eyeDistance);
  if (!seen) return HIDDEN;
  const along = (seen.across - (DOOR.width - NAMEPLATE.width) / 2) / NAMEPLATE.width;
  const onPlate = 1 - stage(Math.abs(along - 0.5), 0.5, 0.75);
  const height = Math.exp(-((seen.up / 0.8) ** 2));
  return {
    x: along * NAMEPLATE.width * geometry.metre,
    y: 0,
    opacity: clamp(strength * onPlate * height * (0.7 + 0.3 * fresnel(seen.facing, 0.6) / 0.6)),
  };
};

export const doorFrame = (progress: number, geometry: SceneGeometry, reducedMotion = false): DoorFrame => {
  const p = clamp(progress);
  const hintOpacity = 1 - stage(p, 0, 0.06);

  if (reducedMotion) {
    const faded = 1 - (1 - clamp(p / 0.8)) ** 2;
    return {
      ...doorFrame(0, geometry),
      hintOpacity,
      doorOpacity: 1 - faded,
      doorVisibility: p >= 0.999 ? "hidden" : "visible",
    };
  }

  const angle = OPEN_ANGLE * p;
  const walked = geometry.stepIn * stage(p, 0.5, 1);
  const depth = geometry.eyeDistance + ROOM_DEPTH;
  const light = corridorLight(angle);
  const brightness = 0.24 + 0.76 * (light.hinge + light.handle) / 2;
  const radians = (angle * Math.PI) / 180;
  // The window lights the face only once it has turned to face into the room.
  const daylight = clamp(0.94 * Math.sin(radians) - 0.34 * Math.cos(radians));
  const lean = sightAcross(angle, geometry.eyeDistance);

  return {
    angle,
    stepIn: walked * geometry.metre,
    roomScale: depth / (depth - walked),
    roomGlare: 0.28 * (1 - stage(p, 0.2, 1)),
    vignette: 1 - stage(p, 0.55, 1),
    hintOpacity,
    doorOpacity: 1,
    doorVisibility: p >= 0.995 ? "hidden" : "visible",
    shade: clamp(1 - brightness - 0.25 * daylight, 0, 0.85),
    falloff: clamp(light.hinge - light.handle),
    daylight,
    leavesA: clamp(0.5 + 1.6 * lean),
    leavesB: clamp(0.5 - 1.6 * lean),
    sheen: varnishGlint(angle, geometry, CORRIDOR_LIGHT, 0.24),
    windowSheen: varnishGlint(angle, geometry, WINDOW_LIGHT, 0.5 * daylight),
    plateGlint: plateGlint(angle, geometry, CORRIDOR_LIGHT, 0.9),
    plateWindowGlint: plateGlint(angle, geometry, WINDOW_LIGHT, 0.75 * daylight),
  };
};
