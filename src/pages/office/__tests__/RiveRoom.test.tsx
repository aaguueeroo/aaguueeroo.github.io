import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RiveRoom } from "../components/RiveRoom";

const room = vi.hoisted(() => ({
  onDrawn: undefined as undefined | (() => void),
  stop: vi.fn(),
  setAwake: vi.fn(),
  fail: false,
}));

vi.mock("../riveRoom", () => ({
  startRoom: vi.fn((_canvas: HTMLCanvasElement, onDrawn: () => void) => {
    room.onDrawn = onDrawn;
    return room.fail
      ? Promise.reject(new Error("no engine"))
      : Promise.resolve({ stop: room.stop, setAwake: room.setAwake });
  }),
}));

afterEach(() => {
  cleanup();
  room.onDrawn = undefined;
  room.stop.mockClear();
  room.setAwake.mockClear();
  room.fail = false;
});

const liveCanvas = (container: HTMLElement) => container.querySelector("canvas") as HTMLCanvasElement;
const picture = (container: HTMLElement, layer: string) =>
  container.querySelector(`img[data-layer="${layer}"]`) as HTMLImageElement;
const stack = (container: HTMLElement) =>
  Array.from(container.querySelectorAll(".office-room > *")).map((el) => el.getAttribute("data-layer") ?? el.tagName.toLowerCase());

describe("RiveRoom", () => {
  it("shows the still room at once and labels it", () => {
    const { container } = render(<RiveRoom awake={false} />);
    expect(screen.getByRole("img", { name: /Julia's office/ })).toBeInTheDocument();
    for (const layer of ["back", "live", "front"]) expect(picture(container, layer)).toBeVisible();
    expect(liveCanvas(container)).not.toHaveClass("office-room__live--shown");
  });

  it("puts the live plants and lamp between the pictures behind and in front of them", () => {
    const { container } = render(<RiveRoom awake={false} />);
    expect(stack(container)).toEqual(["back", "live", "canvas", "front"]);
  });

  it("offers each picture in three widths, sized for a room that covers the view", () => {
    const { container } = render(<RiveRoom awake={false} />);
    const back = picture(container, "back");
    expect(back.getAttribute("srcset")).toMatch(/1536w, .+ 2304w, .+ 3072w$/);
    expect(back.getAttribute("sizes")).toBe("max(100vw, 150vh)");
    expect(back.getAttribute("alt")).toBe("");
  });

  it("starts loading the live room right away and swaps it in for its still picture once drawn", async () => {
    const { container } = render(<RiveRoom awake={false} />);
    expect(room.onDrawn).toBeTypeOf("function");
    await act(async () => room.onDrawn?.());
    expect(liveCanvas(container)).toHaveClass("office-room__live--shown");
    expect(picture(container, "live")).toHaveClass("office-room__layer--hidden");
    expect(picture(container, "back")).not.toHaveClass("office-room__layer--hidden");
    expect(picture(container, "front")).not.toHaveClass("office-room__layer--hidden");
  });

  it("keeps the room resting while the door is shut, and wakes it when the door opens", async () => {
    const { rerender } = render(<RiveRoom awake={false} />);
    await act(async () => {});
    expect(room.setAwake).toHaveBeenLastCalledWith(false);
    rerender(<RiveRoom awake />);
    expect(room.setAwake).toHaveBeenLastCalledWith(true);
    rerender(<RiveRoom awake={false} />);
    expect(room.setAwake).toHaveBeenLastCalledWith(false);
  });

  it("wakes a room that loads after the door has opened", async () => {
    render(<RiveRoom awake />);
    await act(async () => {});
    expect(room.setAwake).toHaveBeenLastCalledWith(true);
  });

  it("stops the room when the page closes", async () => {
    const { unmount } = render(<RiveRoom awake={false} />);
    await act(async () => {});
    unmount();
    expect(room.stop).toHaveBeenCalledTimes(1);
  });

  it("keeps the still room when the engine can't load", async () => {
    room.fail = true;
    const { container } = render(<RiveRoom awake={false} />);
    await act(async () => {});
    expect(picture(container, "live")).not.toHaveClass("office-room__layer--hidden");
    expect(liveCanvas(container)).not.toHaveClass("office-room__live--shown");
  });
});
