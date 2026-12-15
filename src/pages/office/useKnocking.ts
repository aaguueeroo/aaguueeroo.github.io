import { MotionValue, useMotionValue } from "framer-motion";
import { RefObject, useEffect, useRef } from "react";
import { createDoorSounds, prepareDoorSounds, Spot } from "./doorSounds";
import {
  ANSWER_MS,
  createKnockCount,
  knockRattle,
  KNOCKS_TO_OPEN,
  LATCH_MS,
  Rattle,
  RATTLE_SPAN_MS,
  rattleSize,
} from "./knocking";

/** Only a shut door can be knocked on; one already ajar just swings. */
const SHUT = 0.02;
/** A touch that moves further or lasts longer than this is a swipe, not a knock. */
const TAP_PX = 10;
const TAP_MS = 400;

const DOOR = ".office-door__face";
const BRONZE = ".office-plate";

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Where a point falls on an element, as shares of its width and of its height from the bottom. */
const spotOn = (element: Element, x: number, y: number): Spot => {
  const box = element.getBoundingClientRect();
  return {
    across: box.width > 0 ? clamp01((x - box.left) / box.width) : 0.5,
    up: box.height > 0 ? clamp01((box.bottom - y) / box.height) : 0.5,
  };
};

/**
 * Knocking: a click on the door, or a tap on a phone, knocks on it where it lands. Three knocks
 * in a row ask to come in, and once the knocking stops the latch clicks and the door opens.
 * Returns how far each knock is pushing the door back in its frame, in degrees.
 */
export const useKnocking = (
  surfaceRef: RefObject<HTMLElement>,
  progress: MotionValue<number>,
  open: () => void,
  reducedMotion: boolean,
): MotionValue<number> => {
  const rattle = useMotionValue(0);
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return;

    const sounds = createDoorSounds();
    // Worked out once the page is idle, so the first knock is as prompt as the rest. Safari
    // has no idle callback: there, shortly after the page has settled.
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(prepareDoorSounds, { timeout: 4000 })
      : window.setTimeout(prepareDoorSounds, 2000);
    const count = createKnockCount();
    let knocks: Rattle[] = [];
    let frame: number | undefined;
    let answer: number | undefined;
    let entering: number | undefined;
    let answering = false;
    let press: { id: number; x: number; y: number; time: number; face: Element } | undefined;

    const shake = () => {
      if (frame !== undefined) return;
      const tick = () => {
        const now = performance.now();
        knocks = knocks.filter((knock) => now - knock.time < RATTLE_SPAN_MS);
        rattle.set(knocks.length ? knockRattle(knocks, now) : 0);
        frame = knocks.length ? requestAnimationFrame(tick) : undefined;
      };
      frame = requestAnimationFrame(tick);
    };

    /** Someone inside turns the handle and opens, unless the visitor has opened it already. */
    const answerDoor = () => {
      answer = undefined;
      if (progress.get() > SHUT) return;
      answering = true;
      count.reset();
      sounds.latch();
      entering = window.setTimeout(() => {
        entering = undefined;
        answering = false;
        sounds.swing();
        openRef.current();
      }, LATCH_MS);
    };

    const knockAt = (face: Element, x: number, y: number, target: EventTarget | null) => {
      if (answering || progress.get() > SHUT) return;
      const now = performance.now();
      const { across, up } = spotOn(face, x, y);
      const plate = target instanceof Element ? target.closest(BRONZE) : null;
      sounds.knock({
        across,
        up,
        pan: clamp01(x / (window.innerWidth || 1)) * 1.2 - 0.6,
        plate: plate ? spotOn(plate, x, y) : undefined,
      });

      if (!reducedMotion) {
        knocks.push({ time: now, size: rattleSize(across) });
        shake();
      }
      if (count.knock(now) >= KNOCKS_TO_OPEN) {
        window.clearTimeout(answer);
        answer = window.setTimeout(answerDoor, ANSWER_MS);
      }
    };

    const doorUnder = (target: EventTarget | null) => (target instanceof Element ? target.closest(DOOR) : null);

    const onPointerDown = (event: PointerEvent) => {
      const face = doorUnder(event.target);
      if (!face || event.isPrimary === false) return;
      // A mouse knocks as the button goes down; a finger only once it lifts without moving,
      // because a touch that moves is a swipe.
      if ((event.pointerType ?? "mouse") === "mouse") {
        if (event.button !== 0 || event.ctrlKey) return;
        event.preventDefault();
        knockAt(face, event.clientX, event.clientY, event.target);
        return;
      }
      press = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now(), face };
    };

    const onPointerUp = (event: PointerEvent) => {
      const start = press;
      press = undefined;
      if (!start || start.id !== event.pointerId) return;
      const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      if (moved > TAP_PX || performance.now() - start.time > TAP_MS) return;
      knockAt(start.face, event.clientX, event.clientY, event.target);
    };

    const onPointerCancel = () => {
      press = undefined;
    };

    surface.addEventListener("pointerdown", onPointerDown);
    surface.addEventListener("pointerup", onPointerUp);
    surface.addEventListener("pointercancel", onPointerCancel);
    return () => {
      surface.removeEventListener("pointerdown", onPointerDown);
      surface.removeEventListener("pointerup", onPointerUp);
      surface.removeEventListener("pointercancel", onPointerCancel);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      window.clearTimeout(answer);
      window.clearTimeout(entering);
      if (frame !== undefined) cancelAnimationFrame(frame);
      rattle.set(0);
      sounds.dispose();
    };
  }, [surfaceRef, progress, reducedMotion, rattle]);

  return rattle;
};
