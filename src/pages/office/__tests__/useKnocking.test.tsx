import { cleanup, renderHook } from "@testing-library/react";
import { motionValue } from "framer-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANSWER_MS, KNOCK_GAP_MS, LATCH_MS, RATTLE_MS } from "../knocking";
import { useKnocking } from "../useKnocking";

const sounds = vi.hoisted(() => ({ knock: vi.fn(), latch: vi.fn(), swing: vi.fn(), dispose: vi.fn() }));
vi.mock("../doorSounds", () => ({ createDoorSounds: () => sounds, prepareDoorSounds: vi.fn() }));

let surface: HTMLElement;
let face: HTMLElement;
let plate: HTMLElement;
let button: HTMLElement;

const knocking = (progress = motionValue(0), reducedMotion = false) => {
  const open = vi.fn();
  const { result } = renderHook(() => useKnocking({ current: surface }, progress, open, reducedMotion));
  return { open, rattle: result.current };
};

const pointer = (type: string, target: Element, options: { x?: number; y?: number; kind?: string } = {}) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    clientX: options.x ?? 100,
    clientY: options.y ?? 100,
  });
  Object.assign(event, { pointerType: options.kind ?? "mouse", pointerId: 1, isPrimary: true });
  target.dispatchEvent(event);
};

/** A click: the knock lands as the button goes down. */
const click = (target: Element = face) => pointer("pointerdown", target);

/** A tap on a phone, which knocks once the finger lifts. */
const tap = (target: Element = face, moved = 0) => {
  pointer("pointerdown", target, { kind: "touch" });
  pointer("pointerup", target, { kind: "touch", y: 100 - moved });
};

const wait = (ms: number) => vi.advanceTimersByTime(ms);

const knockThrice = (knock: () => void, gap = 250) => {
  knock();
  wait(gap);
  knock();
  wait(gap);
  knock();
};

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
  });
  Object.values(sounds).forEach((spy) => spy.mockClear());
  surface = document.body.appendChild(document.createElement("main"));
  face = surface.appendChild(document.createElement("div"));
  face.className = "office-door__face";
  plate = face.appendChild(document.createElement("div"));
  plate.className = "office-plate";
  plate.appendChild(document.createElement("h1"));
  button = surface.appendChild(document.createElement("button"));
});

afterEach(() => {
  cleanup();
  surface.remove();
  vi.useRealTimers();
});

describe("useKnocking", () => {
  it("knocks on each click and opens once three knocks have died away", () => {
    const { open } = knocking();
    knockThrice(click);
    expect(sounds.knock).toHaveBeenCalledTimes(3);

    wait(ANSWER_MS - 1);
    expect(sounds.latch).not.toHaveBeenCalled();
    wait(1);
    expect(sounds.latch).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
    wait(LATCH_MS);
    expect(open).toHaveBeenCalledTimes(1);
    expect(sounds.swing).toHaveBeenCalledTimes(1);
  });

  it("waits for a longer knocking to stop before answering", () => {
    const { open } = knocking();
    knockThrice(click);
    wait(400);
    click();
    wait(400);
    click();
    wait(ANSWER_MS + LATCH_MS - 1);
    expect(open).not.toHaveBeenCalled();
    wait(1);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("does not open for two knocks, or for knocks too far apart", () => {
    const { open } = knocking();
    click();
    wait(250);
    click();
    wait(3000);
    knockThrice(click, KNOCK_GAP_MS + 100);
    wait(3000);
    expect(sounds.knock).toHaveBeenCalledTimes(5);
    expect(open).not.toHaveBeenCalled();
  });

  it("knocks with a tap on a phone, but not at the start of a swipe", () => {
    const { open } = knocking();
    tap(face, 60);
    expect(sounds.knock).not.toHaveBeenCalled();
    knockThrice(() => tap());
    wait(ANSWER_MS + LATCH_MS);
    expect(sounds.knock).toHaveBeenCalledTimes(3);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("knocks on the plate where it is hit, and on the wood elsewhere", () => {
    knocking();
    click(plate.firstElementChild!);
    click(face);
    expect(sounds.knock.mock.calls.map(([knock]) => knock.plate !== undefined)).toEqual([true, false]);
  });

  it("ignores clicks off the door, and a door that is not shut", () => {
    const progress = motionValue(0);
    const { open } = knocking(progress);
    knockThrice(() => click(button));
    progress.set(0.4);
    knockThrice(click);
    wait(3000);
    expect(sounds.knock).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it("does not answer if the visitor has started opening the door meanwhile", () => {
    const progress = motionValue(0);
    const { open } = knocking(progress);
    knockThrice(click);
    progress.set(0.3);
    wait(3000);
    expect(sounds.latch).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it("rocks the door back a little with each knock, unless motion is reduced", () => {
    const { rattle } = knocking();
    click();
    wait(RATTLE_MS);
    expect(rattle.get()).toBeGreaterThan(0.05);
    wait(1000);
    expect(rattle.get()).toBe(0);
    cleanup();

    const still = knocking(motionValue(0), true).rattle;
    click();
    wait(RATTLE_MS);
    expect(still.get()).toBe(0);
  });
});
