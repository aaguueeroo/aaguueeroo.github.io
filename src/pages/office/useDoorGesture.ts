import { animate, MotionValue, useMotionValue } from "framer-motion";
import { RefObject, useCallback, useEffect, useRef } from "react";
import { advance, DoorState, hold, release, shut, swingTo } from "./doorPhysics";
import { createWheelGesture, IDLE_MS, isNotched } from "./wheelGesture";

/** Scrolling this share of the screen's height swings the door all the way, if held. */
const WHEEL_LENGTH = 0.5;
const TOUCH_LENGTH = 0.55;
/** The hand may press a little past either end, against the frame or the stop. */
const OVERREACH = 0.08;
/** How far back the hand's speed is measured, in milliseconds. */
const RECENT_MS = 90;
/** A swipe shorter than this is a tap, when motion is reduced. */
const SWIPE_PX = 24;

const FADE = { duration: 0.3, ease: "linear" } as const;

const OPEN_KEYS = ["ArrowDown", "PageDown", "End", " "];
const CLOSE_KEYS = ["ArrowUp", "PageUp", "Home"];

const clampHand = (value: number) => Math.min(1 + OVERREACH, Math.max(-OVERREACH, value));

/** The hand's recent positions, to know how fast it was moving when it let go. */
const createTrail = () => {
  let points: { time: number; hand: number }[] = [];
  return {
    add(time: number, hand: number) {
      points = [...points.filter((point) => time - point.time <= RECENT_MS), { time, hand }];
    },
    speed(now: number) {
      const recent = points.filter((point) => now - point.time <= RECENT_MS);
      if (recent.length < 2) return 0;
      const first = recent[0];
      const last = recent[recent.length - 1];
      return ((last.hand - first.hand) * 1000) / Math.max(16, last.time - first.time);
    },
    clear() {
      points = [];
    },
  };
};

/**
 * How far open the door is, from 0 to 1. It follows the visitor's scroll or finger for as long as
 * they keep it up, and only once they let go does it swing, with the physics of a real door, to
 * whichever side they were heading for. It never stops half way.
 */
export const useDoorGesture = (
  surfaceRef: RefObject<HTMLElement>,
  reducedMotion: boolean,
): { progress: MotionValue<number>; open: () => void } => {
  const progress = useMotionValue(0);
  const door = useRef<DoorState>(shut());
  const frame = useRef<number>();
  const fade = useRef<{ stop: () => void }>();

  const run = useCallback(() => {
    if (frame.current !== undefined) return;
    let last = performance.now();
    const tick = (now: number) => {
      // A long gap means the tab was hidden: carry on from where it was.
      door.current = advance(door.current, Math.min(0.05, Math.max(0, now - last) / 1000));
      last = now;
      progress.set(door.current.position);
      frame.current = door.current.control.kind === "rest" ? undefined : requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [progress]);

  const update = useCallback(
    (next: DoorState) => {
      door.current = next;
      run();
    },
    [run],
  );

  /** Opens or closes in one go: a key, a button, a notch of the wheel. */
  const swing = useCallback(
    (target: 0 | 1) => {
      if (reducedMotion) {
        fade.current?.stop();
        door.current = { ...shut(), position: target };
        fade.current = animate(progress, target, FADE);
        return;
      }
      update(swingTo(door.current, target));
    },
    [progress, reducedMotion, update],
  );

  useEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return;

    const wheel = createWheelGesture();
    const trail = createTrail();
    let idle: number | undefined;
    let hand = 0;
    let touch: { y: number; from: number } | undefined;

    const grab = (now: number) => {
      hand = door.current.position;
      trail.clear();
      trail.add(now, hand);
      update(hold(door.current, hand));
    };

    const moveHand = (now: number, to: number) => {
      hand = clampHand(to);
      trail.add(now, hand);
      update(hold(door.current, hand));
    };

    const letGo = (now: number) => {
      if (door.current.control.kind !== "held") return;
      update(release(door.current, trail.speed(now)));
    };

    const onWheel = (event: WheelEvent) => {
      // Pinching to zoom arrives as a wheel event with ctrl held.
      if (event.ctrlKey) return;
      event.preventDefault();
      const scale = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? window.innerHeight : 1;
      const delta = event.deltaY * scale;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      const now = performance.now();
      const notched = isNotched(event as WheelEvent & { wheelDeltaY?: number });
      const action = wheel.feed({ delta, time: now, notched });

      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        if (wheel.idle().kind === "release") letGo(performance.now());
      }, IDLE_MS);

      if (action.kind === "push") return swing(action.direction > 0 ? 1 : 0);
      if (reducedMotion) {
        if (action.kind === "grab") swing(delta > 0 ? 1 : 0);
        return;
      }
      const length = Math.min(520, Math.max(300, window.innerHeight * WHEEL_LENGTH));
      if (action.kind === "grab") {
        grab(now);
        moveHand(now, hand + delta / length);
      } else if (action.kind === "move") {
        moveHand(now, hand + delta / length);
      } else if (action.kind === "release") {
        letGo(now);
      }
    };

    const onTouchStart = (event: TouchEvent) => {
      // Two fingers are a zoom, not a swipe.
      if (event.touches.length !== 1) {
        if (touch) letGo(performance.now());
        touch = undefined;
        return;
      }
      fade.current?.stop();
      touch = { y: event.touches[0].clientY, from: door.current.position };
      if (!reducedMotion) grab(performance.now());
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!touch || event.touches.length !== 1) return;
      event.preventDefault();
      if (reducedMotion) return;
      const travel = (touch.y - event.touches[0].clientY) / (window.innerHeight * TOUCH_LENGTH);
      moveHand(performance.now(), touch.from + travel);
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (!touch) return;
      const start = touch;
      touch = undefined;
      if (reducedMotion) {
        const lift = event.changedTouches?.[0];
        const travel = lift ? start.y - lift.clientY : 0;
        if (Math.abs(travel) > SWIPE_PX) swing(travel > 0 ? 1 : 0);
        return;
      }
      letGo(performance.now());
    };

    const onKeyDown = (event: KeyboardEvent) => {
      // Space on a button or link belongs to that control.
      if (event.key === " " && event.target instanceof Element && event.target.closest("button, a")) return;
      const target = OPEN_KEYS.includes(event.key) ? 1 : CLOSE_KEYS.includes(event.key) ? 0 : null;
      if (target === null || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      swing(target);
    };

    surface.addEventListener("wheel", onWheel, { passive: false });
    surface.addEventListener("touchstart", onTouchStart, { passive: true });
    surface.addEventListener("touchmove", onTouchMove, { passive: false });
    surface.addEventListener("touchend", onTouchEnd);
    surface.addEventListener("touchcancel", onTouchEnd);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(idle);
      surface.removeEventListener("wheel", onWheel);
      surface.removeEventListener("touchstart", onTouchStart);
      surface.removeEventListener("touchmove", onTouchMove);
      surface.removeEventListener("touchend", onTouchEnd);
      surface.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [surfaceRef, reducedMotion, swing, update]);

  useEffect(
    () => () => {
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
      frame.current = undefined;
      fade.current?.stop();
    },
    [],
  );

  return { progress, open: () => swing(1) };
};
