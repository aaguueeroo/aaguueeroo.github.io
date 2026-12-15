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

/** Everything that moves with the door, recomputed once per frame and written straight to the page. */
export const useDoorFrame = (
  progress: MotionValue<number>,
  geometry: SceneGeometry,
  reducedMotion: boolean,
): DoorFrameValues => {
  const [values] = useState(() => {
    const flat = flatten(doorFrame(progress.get(), geometry, reducedMotion));
    return Object.fromEntries(
      Object.entries(flat).map(([key, value]) => [key, motionValue(value)]),
    ) as unknown as DoorFrameValues;
  });

  useEffect(() => {
    const update = (value: number) => {
      const flat = flatten(doorFrame(value, geometry, reducedMotion));
      for (const key of Object.keys(flat) as (keyof Flat)[]) {
        (values[key] as MotionValue<unknown>).set(flat[key]);
      }
    };
    update(progress.get());
    return progress.on("change", update);
  }, [progress, geometry, reducedMotion, values]);

  return values;
};
