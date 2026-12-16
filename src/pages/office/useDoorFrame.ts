import { motionValue, MotionValue } from "framer-motion";
import { useEffect, useState } from "react";
import { doorFrame, DoorFrame } from "./doorMotion";
import { SceneGeometry } from "./scene";

const flatten = (frame: DoorFrame) => ({
  angle: frame.angle,
  /** Turns the pull back to face the visitor: a round bar looks the same from every side. */
  facing: -frame.angle,
  stepIn: frame.stepIn,
  roomScale: frame.roomScale,
  roomGlare: frame.roomGlare,
  vignette: frame.vignette,
  hintOpacity: frame.hintOpacity,
  hintVisibility: frame.hintOpacity > 0 ? "visible" : "hidden",
  doorOpacity: frame.doorOpacity,
  doorVisibility: frame.doorVisibility,
  shade: frame.shade,
  falloff: frame.falloff,
  daylight: frame.daylight,
  leavesA: frame.leavesA,
  leavesB: frame.leavesB,
  sheenX: frame.sheen.x,
  sheenY: frame.sheen.y,
  sheenOpacity: frame.sheen.opacity,
  windowSheenX: frame.windowSheen.x,
  windowSheenY: frame.windowSheen.y,
  windowSheenOpacity: frame.windowSheen.opacity,
  plateGlintX: frame.plateGlint.x,
  plateGlintOpacity: frame.plateGlint.opacity,
  plateWindowGlintX: frame.plateWindowGlint.x,
  plateWindowGlintOpacity: frame.plateWindowGlint.opacity,
});

type Flat = ReturnType<typeof flatten>;
export type DoorFrameValues = { [Key in keyof Flat]: MotionValue<Flat[Key]> };

/**
 * The play of light within the door's surface: the leaves catching the light in turn, and the
 * lamp and the window mirrored in the varnish and the plate. These keep their look from the shut
 * door. Changing them as the door swings made the browser repaint the whole door, several screens
 * of it, on every frame, and the swing stuttered (about half its frames late or dropped at a
 * retina 1512 x 945 view). While it swings, the door's shading still deepens, and that layer
 * covers them too.
 */
export const SURFACE_LIGHT = [
  "leavesA",
  "leavesB",
  "sheenX",
  "sheenY",
  "sheenOpacity",
  "windowSheenX",
  "windowSheenY",
  "windowSheenOpacity",
  "plateGlintX",
  "plateGlintOpacity",
  "plateWindowGlintX",
  "plateWindowGlintOpacity",
] as const satisfies readonly (keyof Flat)[];

const SURFACE = new Set<keyof Flat>(SURFACE_LIGHT);

/** How the door looks at `progress`, with the surface light of the shut door. */
const frameAt = (progress: number, shut: Flat, geometry: SceneGeometry, reducedMotion: boolean): Flat => {
  const flat = flatten(doorFrame(progress, geometry, reducedMotion));
  for (const key of SURFACE_LIGHT) (flat as Record<keyof Flat, unknown>)[key] = shut[key];
  return flat;
};

/**
 * Everything that moves with the door, recomputed once per frame and written straight to the
 * page: the swing, the walk in, and the shading. The surface light is set once, as on the shut door.
 */
export const useDoorFrame = (
  progress: MotionValue<number>,
  geometry: SceneGeometry,
  reducedMotion: boolean,
): DoorFrameValues => {
  const [values] = useState(() => {
    const shut = flatten(doorFrame(0, geometry, reducedMotion));
    const flat = frameAt(progress.get(), shut, geometry, reducedMotion);
    return Object.fromEntries(
      Object.entries(flat).map(([key, value]) => [key, motionValue(value)]),
    ) as unknown as DoorFrameValues;
  });

  useEffect(() => {
    const shut = flatten(doorFrame(0, geometry, reducedMotion));
    const keys = Object.keys(shut) as (keyof Flat)[];
    const moving = keys.filter((key) => !SURFACE.has(key));
    for (const key of SURFACE_LIGHT) (values[key] as MotionValue<unknown>).set(shut[key]);
    const update = (value: number) => {
      const flat = frameAt(value, shut, geometry, reducedMotion);
      for (const key of moving) (values[key] as MotionValue<unknown>).set(flat[key]);
    };
    update(progress.get());
    return progress.on("change", update);
  }, [progress, geometry, reducedMotion, values]);

  return values;
};
