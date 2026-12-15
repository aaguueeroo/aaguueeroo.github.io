/**
 * Reads wheel events as gestures, since browsers say nothing about fingers on a trackpad.
 *
 * - A mouse wheel turns in notches: each one is a deliberate push, so it opens or closes at once.
 * - A trackpad sends a stream of small steps while the fingers move. The door is held for as long
 *   as they keep coming. When the fingers lift after a swipe, the system goes on sending steps
 *   that shrink smoothly (momentum): that is the moment of letting go, so the door is released
 *   then and the rest of the momentum is ignored. Without momentum, a short pause lets go.
 * - Scrolling again while the door swings takes hold of it again where it is.
 */
export type WheelAction =
  | { kind: "grab"; delta: number }
  | { kind: "move"; delta: number }
  | { kind: "release" }
  | { kind: "push"; direction: 1 | -1 }
  | { kind: "ignore" };

export interface WheelStep {
  /** Pixels, positive to scroll down (open). */
  delta: number;
  /** Milliseconds. */
  time: number;
  notched: boolean;
}

/** A pause this long between steps means the fingers have stopped or lifted. */
export const IDLE_MS = 110;

/** Momentum: this many steps in a row, each a steady fraction of the one before. */
const MOMENTUM_STEPS = 4;
const MOMENTUM_RATIO = [0.7, 1] as const;
const MOMENTUM_SPREAD = 0.14;

type Phase = "idle" | "holding" | "coasting" | "notched";

/** True when the event comes from a wheel that turns in notches rather than from a trackpad. */
export const isNotched = (event: Pick<WheelEvent, "deltaMode" | "deltaY"> & { wheelDeltaY?: number }) => {
  if (event.deltaMode !== 0) return true;
  const legacy = event.wheelDeltaY;
  // Trackpads report the old wheelDelta as -3 times deltaY; notched wheels in multiples of 120.
  return !!legacy && legacy !== -3 * event.deltaY && legacy % 120 === 0;
};

export const createWheelGesture = () => {
  let phase: Phase = "idle";
  let direction = 0;
  let lastTime = -Infinity;
  let sizes: number[] = [];
  let peak = 0;

  const start = (size: number, sign: number) => {
    direction = sign;
    sizes = [size];
    peak = size;
  };

  /** Steps that keep shrinking by a steady ratio, well below the gesture's fastest. */
  const isMomentum = () => {
    if (sizes.length < MOMENTUM_STEPS || peak < 4) return false;
    const recent = sizes.slice(-MOMENTUM_STEPS);
    const ratios = recent.slice(1).map((size, index) => size / recent[index]);
    return (
      ratios.every((ratio) => ratio >= MOMENTUM_RATIO[0] && ratio <= MOMENTUM_RATIO[1]) &&
      ratios.some((ratio) => ratio < 1) &&
      Math.max(...ratios) - Math.min(...ratios) <= MOMENTUM_SPREAD &&
      recent[recent.length - 1] <= 0.9 * peak
    );
  };

  const feed = ({ delta, time, notched }: WheelStep): WheelAction => {
    const gap = time - lastTime;
    lastTime = time;
    const size = Math.abs(delta);
    const sign = Math.sign(delta);
    if (!sign) return { kind: "ignore" };

    // A gesture that starts with a big step is a wheel too, whatever it reports.
    const fresh = gap > IDLE_MS || phase === "idle";
    if (notched || (fresh && size >= 50) || (phase === "notched" && !fresh)) {
      phase = "notched";
      return { kind: "push", direction: sign > 0 ? 1 : -1 };
    }

    if (fresh || phase === "notched") {
      phase = "holding";
      start(size, sign);
      return { kind: "grab", delta };
    }

    if (phase === "coasting") {
      // Momentum never turns back or speeds up: either means new fingers on the trackpad.
      const previous = sizes[sizes.length - 1];
      if (sign !== direction || size > previous * 1.35 + 1.5) {
        phase = "holding";
        start(size, sign);
        return { kind: "grab", delta };
      }
      sizes.push(size);
      return { kind: "ignore" };
    }

    if (sign !== direction) {
      start(size, sign);
      return { kind: "move", delta };
    }
    sizes.push(size);
    peak = Math.max(peak, size);
    if (isMomentum()) {
      phase = "coasting";
      return { kind: "release" };
    }
    return { kind: "move", delta };
  };

  /** Called once no step has come for IDLE_MS. */
  const idle = (): WheelAction => {
    const wasHolding = phase === "holding";
    phase = "idle";
    return wasHolding ? { kind: "release" } : { kind: "ignore" };
  };

  return { feed, idle };
};
