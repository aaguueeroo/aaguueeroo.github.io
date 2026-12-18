/**
 * The entrance in real units, so that the door turns as a real door seen by a real visitor.
 *
 * Metres, seen from the corridor: x to the right, y up from the visitor's eye height, z towards
 * the visitor. The closed door stands in the plane z = 0, hinged on its left edge, and swings
 * away into the office. The visitor stands centred on it, at `eyeDistance`, looking straight ahead.
 */
export const DOOR = {
  width: 1,
  /** A floor-to-ceiling door. Only the part from `bottom` up can ever come into view. */
  top: 2.7,
  bottom: 0.45,
  /** The visitor's eye height, which is also the height of the middle of the nameplate. */
  eye: 1.6,
};

export const NAMEPLATE = { width: 0.3, height: 0.096 };

/** Degrees the door swings before it meets its stop. */
export const OPEN_ANGLE = 100;

/** The room is a flat picture this far behind the doorway. */
export const ROOM_DEPTH = 2.9;

type Vec = [number, number, number];

/** A downlight in the corridor ceiling, above and in front of the door. */
export const CORRIDOR_LIGHT: Vec = [0.1, 0.95, 0.55];
/** The office window, inside the room on the right. */
export const WINDOW_LIGHT: Vec = [2.6, 0.35, -2.4];

export interface SceneGeometry {
  /** Pixels per metre on the closed door. */
  metre: number;
  /** CSS perspective: the distance from the eye to the closed door, in pixels. */
  perspective: number;
  /** The same distance in metres. */
  eyeDistance: number;
  /** How far the visitor walks in once the door is open, in metres. */
  stepIn: number;
}

/**
 * Frames the closed door so it covers the screen with room to spare on every side, and sets a
 * natural field of view of about 70° across the diagonal. On a computer the plate takes a little
 * over a third of the width; on a phone, where the visitor leans in, most of it.
 */
export const sceneGeometry = (width: number, height: number): SceneGeometry => {
  const plate = Math.max(0.39 * width, Math.min(0.8 * width, 300));
  const metre = Math.max(1.3 * width, 0.8 * height, plate / NAMEPLATE.width);
  const perspective = 0.714 * Math.hypot(width, height);
  const eyeDistance = perspective / metre;
  // Walk in far enough for the open door to leave the screen, never as far as the doorway itself.
  return { metre, perspective, eyeDistance, stepIn: Math.min(0.6, 0.9 * eyeDistance) };
};

const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (a: Vec) => Math.sqrt(dot(a, a));

/** The door at `angle` degrees: its hinge, the direction across it, and the way its face points. */
export const doorPose = (angle: number) => {
  const a = (angle * Math.PI) / 180;
  return {
    hinge: [-DOOR.width / 2, 0, 0] as Vec,
    across: [Math.cos(a), 0, -Math.sin(a)] as Vec,
    normal: [Math.sin(a), 0, Math.cos(a)] as Vec,
  };
};

/** The point of the door `across` metres from the hinge and `up` metres above eye height. */
export const pointOnDoor = (angle: number, across: number, up: number): Vec => {
  const pose = doorPose(angle);
  return add(add(pose.hinge, scale(pose.across, across)), [0, up, 0]);
};

/**
 * Where the visitor sees `light` reflected in the door's face, in door coordinates, or null while
 * the light is behind the door. `facing` is the cosine between the face and the line of sight
 * there: small at grazing angles, where varnish and metal reflect the most.
 */
export const reflection = (angle: number, light: Vec, eyeDistance: number) => {
  const { hinge, across, normal } = doorPose(angle);
  const eye: Vec = [0, 0, eyeDistance];
  const lightSide = dot(sub(light, hinge), normal);
  const eyeSide = dot(sub(eye, hinge), normal);
  if (lightSide <= 0 || eyeSide <= 0) return null;
  const mirroredEye = sub(eye, scale(normal, 2 * eyeSide));
  const point = add(light, scale(sub(mirroredEye, light), lightSide / (lightSide + eyeSide)));
  const toEye = sub(eye, point);
  return { across: dot(sub(point, hinge), across), up: point[1], facing: dot(toEye, normal) / length(toEye) };
};

/** Light falling on the door from a lamp at `light` (cosine over distance squared). */
export const irradiance = (angle: number, across: number, up: number, light: Vec) => {
  const toLight = sub(light, pointOnDoor(angle, across, up));
  const distance = length(toLight);
  return Math.max(0, dot(toLight, doorPose(angle).normal) / distance) / (distance * distance);
};

/** How much more a varnished or metal surface reflects at this viewing angle (Schlick). */
export const fresnel = (facing: number, base = 0.04) => base + (1 - base) * (1 - Math.max(0, facing)) ** 5;

/**
 * Which way the line of sight leans across the middle of the door: 0 straight on, towards 1 as
 * the eye looks along the face from the handle's side.
 */
export const sightAcross = (angle: number, eyeDistance: number) => {
  const toEye = sub([0, 0, eyeDistance], pointOnDoor(angle, DOOR.width / 2, 0));
  return dot(toEye, doorPose(angle).across) / length(toEye);
};
