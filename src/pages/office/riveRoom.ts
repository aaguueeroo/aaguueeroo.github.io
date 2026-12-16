import fallbackWasmUrl from "@rive-app/webgl2/rive_fallback.wasm?url";
import wasmUrl from "@rive-app/webgl2/rive.wasm?url";
import roomUrl from "../../assets/office/office-live.riv?url";

/**
 * What is live in the room: the fig, the snake plant and the desk lamp, on an artboard of their
 * own ("Office live", 1536 x 1024 px like the room's "Office") where they stand in the room. The
 * rest of the room is pictures, behind and in front of them (see `roomPictures`).
 */
export const ROOM = { artboard: "Office live", stateMachine: "State Machine 1", width: 1536, height: 1024 };

/**
 * The live parts are drawn on the graphics card (WebGL 2), which held 60 fps in Chrome even for
 * the whole room at a retina 1512 x 945 view, where the canvas renderer managed 26. Very large
 * screens are drawn a little softer, within the budget.
 */
const MAX_RATIO = 2;
const MAX_PIXELS = 8_000_000;
/** How long to look whether the live parts have been drawn before showing them anyway. */
const GIVE_UP_MS = 25_000;
/** How long a canvas that stays empty may be waiting for Rive's splash before it counts as drawn. */
const NO_SPLASH_MS = 2000;
/** Side of the tiny copy of the canvas that is read to see what it shows. */
const PROBE = 8;
/** Rive's splash fades out; it is left to finish before the room may rest. */
const SPLASH_FADE_MS = 1000;

/** The door's progress (0 shut, 1 open) at which the room comes alive, and below which it rests. */
export const WAKE_AT = 0.99;
export const REST_BELOW = 0.97;

/**
 * Whether the room should be alive at this point of the door's swing. The door bounces a little
 * as it reaches the open stop, so it wakes and rests at different points and doesn't flicker.
 */
export const roomAwake = (wasAwake: boolean, progress: number): boolean =>
  wasAwake ? progress >= REST_BELOW : progress >= WAKE_AT;

/** The live room, once loaded. */
export interface Room {
  /** Plays the room while the door is open; rests it, as a still frame, while the door moves or is shut. */
  setAwake(awake: boolean): void;
  /** Stops and frees everything. */
  stop(): void;
}

/** Canvas pixels per CSS pixel for the room: the screen's own density, up to 2, within the pixel budget. */
export const drawingRatio = (width: number, height: number, devicePixelRatio: number): number => {
  const wanted = Math.min(MAX_RATIO, Math.max(1, devicePixelRatio));
  const area = Math.max(1, width * height);
  return Math.max(0.75, Math.min(wanted, Math.sqrt(MAX_PIXELS / area)));
};

/**
 * What sampled pixels (RGBA, four numbers each) of the live canvas show. Rive's splash covers the
 * whole canvas; the plants and the lamp cover a little of it and leave the rest clear, so the
 * pictures show through. While the splash fades out, the samples are all partly see-through.
 */
export type CanvasSight = "nothing" | "splash" | "fading" | "parts";

const OPAQUE = 250;
const CLEAR = 8;

export const readCanvas = (rgba: ArrayLike<number>): CanvasSight => {
  let samples = 0;
  let opaque = 0;
  let clear = 0;
  for (let i = 3; i < rgba.length; i += 4) {
    samples += 1;
    if (rgba[i] >= OPAQUE) opaque += 1;
    if (rgba[i] <= CLEAR) clear += 1;
  }
  if (samples === 0 || clear === samples) return "nothing";
  if (opaque === samples) return "splash";
  return clear * 2 >= samples ? "parts" : "fading";
};

/**
 * Whether the live parts are on the canvas, given what it shows now, whether Rive's splash has
 * been seen, and how long the canvas has been watched. An empty canvas counts once the splash
 * has gone (on a narrow screen neither plant nor the lamp may be in view), or if no splash came.
 */
export const partsDrawn = (sight: CanvasSight, splashSeen: boolean, watchedMs: number): boolean =>
  sight === "parts" || (sight === "nothing" && (splashSeen || watchedMs >= NO_SPLASH_MS));

/**
 * Loads the Rive engine and the live parts into `canvas` and plays them until they are drawn,
 * which `onDrawn` reports. From then on they play only while awake. Rejects where the browser
 * can't draw them, and the still pictures stay.
 */
export const startRoom = async (canvas: HTMLCanvasElement, onDrawn: () => void): Promise<Room> => {
  if (typeof WebGL2RenderingContext === "undefined") throw new Error("WebGL 2 is not available");
  const { Alignment, EventType, Fit, Layout, Rive, RuntimeLoader } = await import("@rive-app/webgl2");
  // The engine is served from this site, not from a CDN.
  RuntimeLoader.setWasmUrl(wasmUrl);
  RuntimeLoader.setWasmFallbackUrl(fallbackWasmUrl);
  RuntimeLoader.setWasmThreadsUrl(null);

  let observer: ResizeObserver | undefined;
  let stopWatching = () => {};
  let awake = false;
  let ready = false;
  let readyTimer = 0;

  // Behind the door, and while it swings, the room is a still frame: nothing is advanced or drawn,
  // and the pointer isn't listened to.
  const apply = () => {
    if (!ready) return;
    if (awake) rive.play();
    else rive.pause();
  };

  // Sized from the room's layout box: Rive measures the box on screen, which is larger while the
  // visitor has stepped in, so the ratio it gets is scaled back by that much.
  const resize = () => {
    const width = canvas.clientWidth;
    if (!width) return;
    const ratio = drawingRatio(width, canvas.clientHeight, window.devicePixelRatio || 1);
    const onScreen = canvas.getBoundingClientRect().width / width || 1;
    rive.resizeDrawingSurfaceToCanvas(ratio / onScreen);
  };

  /**
   * Looks at what Rive has drawn until it is the live parts. A WebGL canvas can only be read
   * between drawing a frame and showing it, so the look is queued from Rive's frame event: it
   * runs once Rive has finished drawing that frame.
   */
  const watchForRoom = () => {
    const probe = document.createElement("canvas");
    probe.width = PROBE;
    probe.height = PROBE;
    const context = probe.getContext("2d", { willReadFrequently: true });
    const started = performance.now();
    let splashSeen = false;
    let done = false;

    const show = () => {
      if (done) return;
      stopWatching();
      onDrawn();
      readyTimer = window.setTimeout(() => {
        ready = true;
        apply();
      }, SPLASH_FADE_MS);
    };
    const look = () => {
      if (done) return;
      try {
        if (!context) return show();
        context.clearRect(0, 0, PROBE, PROBE);
        context.drawImage(canvas, 0, 0, PROBE, PROBE);
        const sight = readCanvas(context.getImageData(0, 0, PROBE, PROBE).data);
        if (sight === "splash") splashSeen = true;
        if (partsDrawn(sight, splashSeen, performance.now() - started)) show();
      } catch {
        show();
      }
    };
    // Every frame is looked at, the first (the splash, if any) and the last: once the splash is
    // over, Rive draws the plants and the lamp and, as they are still, stops drawing.
    const onFrame = () => queueMicrotask(look);

    const giveUp = window.setTimeout(show, GIVE_UP_MS);
    rive.on(EventType.Advance, onFrame);
    stopWatching = () => {
      done = true;
      window.clearTimeout(giveUp);
      rive.off(EventType.Advance, onFrame);
    };
  };

  const rive = new Rive({
    src: roomUrl,
    canvas,
    artboard: ROOM.artboard,
    stateMachines: ROOM.stateMachine,
    autoplay: true,
    layout: new Layout({ fit: Fit.Cover, alignment: Alignment.Center }),
    enableRiveAssetCDN: false,
    // While nothing moves (the plants and the lamp report when they are still), nothing is drawn.
    // Where nothing is drawn the canvas is clear and the pictures show through.
    enableSettling: true,
    // Swipes over the room still reach the door, and pinching still zooms.
    isTouchScrollEnabled: true,
    onLoad: () => {
      resize();
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(resize);
        observer.observe(canvas);
      }
      watchForRoom();
    },
  });

  return {
    setAwake: (value) => {
      awake = value;
      apply();
    },
    stop: () => {
      stopWatching();
      window.clearTimeout(readyTimer);
      observer?.disconnect();
      rive.cleanup();
    },
  };
};
