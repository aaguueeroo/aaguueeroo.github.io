import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDoorGesture } from "../useDoorGesture";
import { IDLE_MS } from "../wheelGesture";

let surface: HTMLElement;

const door = () => renderHook(() => useDoorGesture({ current: surface }, false)).result.current.progress;

const wheel = (deltaY: number, notched = false) => {
  const event = new WheelEvent("wheel", { deltaY, cancelable: true });
  if (notched) Object.defineProperty(event, "wheelDeltaY", { value: -1.2 * deltaY });
  surface.dispatchEvent(event);
};

const touch = (type: string, y: number) => {
  const event = new Event(type, { cancelable: true });
  const point = [{ clientY: y }];
  Object.assign(event, { touches: type === "touchend" ? [] : point, changedTouches: point });
  surface.dispatchEvent(event);
};

/** Lets the door run its course, frame by frame. */
const wait = (ms: number) => vi.advanceTimersByTime(ms);

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "Date",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "performance",
    ],
  });
  surface = document.body.appendChild(document.createElement("div"));
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
});

afterEach(() => {
  cleanup();
  surface.remove();
  vi.useRealTimers();
});

describe("useDoorGesture", () => {
  it("opens all the way with one notch of a mouse wheel, and closes with one back", () => {
    const progress = door();
    wheel(100, true);
    wait(2500);
    expect(progress.get()).toBe(1);
    wheel(-100, true);
    wait(2500);
    expect(progress.get()).toBe(0);
  });

  it("follows a trackpad while it scrolls and only then settles, never half way", () => {
    const progress = door();
    for (let i = 0; i < 40; i++) {
      wheel(5);
      wait(16);
    }
    // 200 px of 400: held half open for as long as the scroll goes on.
    expect(progress.get()).toBeGreaterThan(0.35);
    expect(progress.get()).toBeLessThan(0.6);
    const held = progress.get();
    for (let i = 0; i < 20; i++) {
      wheel(i % 2 ? 1 : -1);
      wait(16);
    }
    expect(progress.get()).toBeCloseTo(held, 1);
    wait(IDLE_MS + 2500);
    expect([0, 1]).toContain(progress.get());
  });

  it("goes back shut when let go after a short, slow scroll", () => {
    const progress = door();
    for (let i = 0; i < 20; i++) {
      wheel(4);
      wait(16);
    }
    expect(progress.get()).toBeGreaterThan(0.05);
    wait(IDLE_MS + 2500);
    expect(progress.get()).toBe(0);
  });

  it("opens with a quick swipe up, however short", () => {
    const progress = door();
    touch("touchstart", 600);
    for (let y = 580; y >= 520; y -= 20) {
      wait(16);
      touch("touchmove", y);
    }
    touch("touchend", 520);
    wait(2500);
    expect(progress.get()).toBe(1);
  });

  it("follows a slow drag and settles on the nearer side when the finger lifts", () => {
    const progress = door();
    touch("touchstart", 600);
    for (let y = 590; y >= 500; y -= 10) {
      wait(100);
      touch("touchmove", y);
    }
    wait(300);
    expect(progress.get()).toBeGreaterThan(0.1);
    expect(progress.get()).toBeLessThan(0.3);
    touch("touchend", 500);
    wait(2500);
    expect(progress.get()).toBe(0);
  });

  it("opens and closes from the keyboard", () => {
    const progress = door();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    wait(2500);
    expect(progress.get()).toBe(1);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp" }));
    wait(2500);
    expect(progress.get()).toBe(0);
  });
});
