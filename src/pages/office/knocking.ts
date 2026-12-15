/**
 * Knocking on the door. Three knocks in a row are a visitor asking to come in: someone inside
 * waits until the knocking stops, turns the handle and lets them in.
 */

/** Knocks that ask to come in. More are fine: the door is answered once they stop. */
export const KNOCKS_TO_OPEN = 3;
/** The longest pause between two knocks of the same series, in milliseconds. */
export const KNOCK_GAP_MS = 900;
/** How long after the last knock the door is answered. */
export const ANSWER_MS = 650;
/** From the click of the latch to the door starting to swing: the bolt has to clear the strike. */
export const LATCH_MS = 110;

/** Counts the knocks of the series under way. */
export const createKnockCount = () => {
  let count = 0;
  let last = -Infinity;
  return {
    /** Adds a knock at `time` (ms) and returns how many the series has so far. */
    knock(time: number) {
      count = time - last <= KNOCK_GAP_MS ? count + 1 : 1;
      last = time;
      return count;
    },
    reset() {
      count = 0;
      last = -Infinity;
    },
  };
};

/**
 * A knock pushes the door back within the play of its latch, a few tenths of a degree, and the
 * seals push it home again. Knocked near the latch it gives most; near the hinges hardly at all.
 */
export const RATTLE_ANGLE = 0.3;
/** Milliseconds from the knock to the door's furthest point. */
export const RATTLE_MS = 22;
/** After this long a knock has died away. */
export const RATTLE_SPAN_MS = 10 * RATTLE_MS;

export interface Rattle {
  /** When the knock landed, in ms. */
  time: number;
  /** How far it pushes the door, in degrees. */
  size: number;
}

/** How far a knock at `across` (0 at the hinges, 1 at the latch edge) pushes the door. */
export const rattleSize = (across: number) => RATTLE_ANGLE * (0.35 + 0.65 * Math.min(1, Math.max(0, across)));

/**
 * The door's give at `now`, in degrees away from the visitor. A heavy door on firm seals is
 * critically damped: each knock is one quick push and return, with no wobble. It never swings
 * the other way, through its frame.
 */
export const knockRattle = (knocks: Rattle[], now: number) =>
  knocks.reduce((sum, knock) => {
    const x = (now - knock.time) / RATTLE_MS;
    return x <= 0 ? sum : sum + knock.size * x * Math.exp(1 - x);
  }, 0);
