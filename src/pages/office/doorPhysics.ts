/**
 * The door as a heavy body turning on its hinges. Its position runs from 0 (shut) to 1 (open
 * against its stop); speeds are in swings per second and forces in swings per second squared.
 *
 * - While the visitor's finger or scroll holds it, a stiff spring ties it to the hand, so it
 *   follows closely but with the weight of a solid door. A latch at the closed end and a magnetic
 *   catch at the open end resist leaving and pull it in the last few degrees.
 * - Once let go, it never stays half way: it is pushed towards the side it was heading for, then
 *   coasts against the friction of its hinges (a steady deceleration, as with real hinges, so it
 *   stops decisively instead of creeping in) and meets the stop at a set speed.
 * - Opening, it lands softly on a rubber stop and rebounds a degree. Closing, it lands harder on
 *   the frame and the latch holds it almost dead.
 */
export interface DoorBody {
  position: number;
  velocity: number;
}

export type DoorControl =
  | { kind: "rest" }
  | { kind: "held"; hand: number }
  | { kind: "swinging"; target: 0 | 1; landed: boolean };

export interface DoorState extends DoorBody {
  control: DoorControl;
}

/** The hand: a spring that settles in about 70 ms, a little faster than it lets the door shake. */
const HAND_STIFFNESS = 900;
const HAND_DAMPING = 54;

/** Latch and catch: their pull rises over the first 2% of the swing, then fades. */
const CATCH_FORCE = 55;
const CATCH_REACH = 0.02;

interface Swing {
  /** The hand's push while the door is too slow to make it on its own. */
  push: number;
  /** Hinge friction once it coasts, and the most a soft-close damper may add to it. */
  friction: number;
  maxBraking: number;
  /** Speed at which it meets the stop, and the share of it that bounces back. */
  landing: number;
  restitution: number;
}

const SWINGS: Record<0 | 1, Swing> = {
  0: { push: 7.5, friction: 1.8, maxBraking: 16, landing: 0.7, restitution: 0.08 },
  1: { push: 6.5, friction: 2.2, maxBraking: 16, landing: 0.45, restitution: 0.35 },
};
/** After the first touch of the stop, the door is only nudged back into place. */
const SETTLING_PUSH = 1.2;

/** How far ahead the door's own speed carries the decision when it is let go, in seconds. */
export const PROJECTION = 0.2;

const STEP = 1 / 240;
const REST_DISTANCE = 2e-4;
const REST_SPEED = 0.01;

export const shut = (): DoorState => ({ position: 0, velocity: 0, control: { kind: "rest" } });

/** The pull of the latch (towards 0) and the catch (towards 1) at this position. */
export const catchForce = (position: number): number => {
  const pull = (distance: number) => {
    const d = Math.max(0, distance) / CATCH_REACH;
    return CATCH_FORCE * d * Math.exp(1 - d);
  };
  return pull(1 - position) - pull(position);
};

/** Which side the door should end on if let go now, moving at `velocity`. */
export const releaseTarget = (position: number, velocity: number): 0 | 1 =>
  position + velocity * PROJECTION >= 0.5 ? 1 : 0;

const swingAcceleration = ({ position, velocity }: DoorBody, target: 0 | 1, landed: boolean): number => {
  const swing = SWINGS[target];
  const direction = target === 1 ? 1 : -1;
  const distance = Math.max(0, (target - position) * direction);
  const speed = velocity * direction;
  const push = landed ? SETTLING_PUSH : swing.push;
  const landing = landed ? 0 : swing.landing;

  // Coasting from here, it would reach the stop at this speed squared.
  const coasting = speed * speed - 2 * swing.friction * distance;
  if (speed <= 0 || coasting < landing * landing) return direction * push;
  // Fast enough: brake evenly so that it arrives at the landing speed.
  const braking = (speed * speed - landing * landing) / (2 * Math.max(distance, 1e-4));
  return -direction * Math.min(swing.maxBraking, Math.max(swing.friction, braking));
};

const step = (state: DoorState, dt: number): DoorState => {
  const { control } = state;
  if (control.kind === "rest") return state;

  const acceleration =
    control.kind === "held"
      ? HAND_STIFFNESS * (control.hand - state.position) - HAND_DAMPING * state.velocity + catchForce(state.position)
      : swingAcceleration(state, control.target, control.landed);

  let velocity = state.velocity + acceleration * dt;
  let position = state.position + velocity * dt;
  let next: DoorControl = control;

  // The frame and the stop.
  if (position <= 0 || position >= 1) {
    const end = position <= 0 ? 0 : 1;
    position = end;
    if (control.kind === "swinging" && control.target === end) {
      velocity = -velocity * SWINGS[end].restitution;
      next = { ...control, landed: true };
    } else {
      velocity = 0;
    }
  }

  if (
    next.kind === "swinging" &&
    Math.abs(position - next.target) < REST_DISTANCE &&
    Math.abs(velocity) < REST_SPEED
  ) {
    return { position: next.target, velocity: 0, control: { kind: "rest" } };
  }
  return { position, velocity, control: next };
};

/** Moves the door on by `seconds`, in small fixed steps so that it behaves the same at any frame rate. */
export const advance = (state: DoorState, seconds: number): DoorState => {
  let next = state;
  for (let elapsed = 0; elapsed < seconds - 1e-9 && next.control.kind !== "rest"; elapsed += STEP) {
    next = step(next, Math.min(STEP, seconds - elapsed));
  }
  return next;
};

export const hold = (state: DoorState, hand = state.position): DoorState => ({
  ...state,
  control: { kind: "held", hand },
});

export const swingTo = (state: DoorState, target: 0 | 1): DoorState =>
  state.control.kind === "swinging" && state.control.target === target
    ? state
    : { ...state, control: { kind: "swinging", target, landed: false } };

/** Lets go of the door, which ends on the side its position and the hand's speed point to. */
export const release = (state: DoorState, handVelocity = state.velocity): DoorState =>
  swingTo(state, releaseTarget(state.position, handVelocity));
