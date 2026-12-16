import { describe, expect, it } from "vitest";
import { drawingRatio, partsDrawn, readCanvas, REST_BELOW, roomAwake, WAKE_AT } from "../riveRoom";

const pixels = (...colours: [number, number, number, number][]) => colours.flat();

type Rgba = [number, number, number, number];

const clear: Rgba = [0, 0, 0, 0];
const leaf: Rgba = [60, 110, 50, 255];
const leafEdge: Rgba = [60, 110, 50, 120];

describe("readCanvas", () => {
  it("sees nothing on a canvas that has not been drawn, or shows nothing in view", () => {
    expect(readCanvas(pixels(clear, clear, clear, clear))).toBe("nothing");
    expect(readCanvas([])).toBe("nothing");
  });

  it("sees Rive's splash, which covers the whole canvas, light or dark", () => {
    expect(readCanvas(pixels([226, 216, 204, 255], [255, 255, 255, 255], [226, 216, 204, 255]))).toBe("splash");
    expect(readCanvas(pixels([0, 0, 0, 255], [0, 0, 0, 255], [255, 255, 255, 255]))).toBe("splash");
  });

  it("sees the splash fading out: every sample partly see-through", () => {
    expect(readCanvas(pixels([0, 0, 0, 128], [0, 0, 0, 128], [0, 0, 0, 128], clear))).toBe("fading");
  });

  it("sees the plants and the lamp: a little drawn, the rest clear", () => {
    expect(readCanvas(pixels(clear, leaf, clear, leafEdge, clear, clear))).toBe("parts");
  });
});

describe("partsDrawn", () => {
  it("waits through the splash and its fading", () => {
    expect(partsDrawn("splash", true, 500)).toBe(false);
    expect(partsDrawn("fading", true, 2500)).toBe(false);
  });

  it("is true once the plants or the lamp show", () => {
    expect(partsDrawn("parts", true, 2600)).toBe(true);
    expect(partsDrawn("parts", false, 100)).toBe(true);
  });

  it("counts an empty canvas as drawn once the splash has gone, as on a narrow phone", () => {
    expect(partsDrawn("nothing", true, 2600)).toBe(true);
  });

  it("doesn't take the blank canvas before the first frame for the room, unless no splash comes", () => {
    expect(partsDrawn("nothing", false, 0)).toBe(false);
    expect(partsDrawn("nothing", false, 1999)).toBe(false);
    expect(partsDrawn("nothing", false, 2000)).toBe(true);
  });
});

describe("drawingRatio", () => {
  it("draws at the screen's own density, up to 2 canvas pixels per layout pixel", () => {
    expect(drawingRatio(1280, 800, 1.5)).toBeCloseTo(1.5);
    expect(drawingRatio(1512, 945, 2)).toBeCloseTo(2);
    expect(drawingRatio(390, 844, 3)).toBeCloseTo(2);
  });

  it("never drops below the layout size on low density screens", () => {
    expect(drawingRatio(1280, 800, 1)).toBeCloseTo(1);
    expect(drawingRatio(1280, 800, 0)).toBeCloseTo(1);
  });

  it("keeps a large screen within the pixel budget", () => {
    const ratio = drawingRatio(2560, 1440, 2);
    expect(2560 * 1440 * ratio * ratio).toBeLessThanOrEqual(8_000_001);
    expect(ratio).toBeLessThan(2);
  });
});

describe("roomAwake", () => {
  it("keeps the room resting while the door is shut or swinging", () => {
    expect(roomAwake(false, 0)).toBe(false);
    expect(roomAwake(false, 0.5)).toBe(false);
    expect(roomAwake(false, WAKE_AT - 0.001)).toBe(false);
  });

  it("wakes it once the door is open", () => {
    expect(roomAwake(false, WAKE_AT)).toBe(true);
    expect(roomAwake(false, 1)).toBe(true);
  });

  it("stays awake through the door's small bounce at the open stop", () => {
    expect(roomAwake(true, (REST_BELOW + WAKE_AT) / 2)).toBe(true);
  });

  it("rests it again once the door is really closing", () => {
    expect(roomAwake(true, REST_BELOW - 0.001)).toBe(false);
  });
});
