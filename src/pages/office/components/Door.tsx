import { motion, MotionValue, useTransform } from "framer-motion";
import { DoorFrameValues } from "../useDoorFrame";
import { Nameplate } from "./Nameplate";
import { PullHandle } from "./PullHandle";

interface DoorProps {
  frame: DoorFrameValues;
  /** How far a knock is pushing the door back in its frame, in degrees. */
  rattle: MotionValue<number>;
}

/** Four leaves of one walnut log, every other one turned over, as a veneer is book-matched. */
const LEAVES = [false, true, false, true];

/**
 * A floor-to-ceiling door in book-matched American black walnut with a satin finish, seen so
 * close that only its veneer and nameplate fit on the screen. Built to real size, it turns as a
 * real door would: the pull and the grain beyond the screen come into view as it swings away.
 * The light on it is worked out from where the corridor lamp and the office window are.
 * Visitors can knock on it, on the wood or on the plate.
 */
export const Door = ({ frame, rattle }: DoorProps) => {
  const turn = useTransform([frame.angle, rattle], ([angle, give]: number[]) => angle + give);

  return (
    <motion.div
      className="office-door"
      style={{ rotateY: turn, opacity: frame.doorOpacity, visibility: frame.doorVisibility }}
    >
      <div className="office-door__face">
        <div className="office-door__veneer">
          {LEAVES.map((mirrored, index) => (
            <div key={index} className={`office-door__leaf${mirrored ? " office-door__leaf--turned" : ""}`} />
          ))}
        </div>
        <div className="office-door__pores" />
        <motion.div className="office-door__leaves office-door__leaves--a" style={{ opacity: frame.leavesA }} />
        <motion.div className="office-door__leaves office-door__leaves--b" style={{ opacity: frame.leavesB }} />
        <div className="office-door__pool" />
        <motion.div
          className="office-door__sheen"
          style={{ x: frame.sheenX, y: frame.sheenY, opacity: frame.sheenOpacity }}
        />
        <motion.div
          className="office-door__sheen office-door__sheen--window"
          style={{ x: frame.windowSheenX, y: frame.windowSheenY, opacity: frame.windowSheenOpacity }}
        />
        <div className="office-door__pull-shadow" />
        <div className="office-door__rose office-door__rose--top" />
        <div className="office-door__rose office-door__rose--bottom" />
        <Nameplate frame={frame} />
        <motion.div className="office-door__daylight" style={{ opacity: frame.daylight }} />
        <motion.div className="office-door__falloff" style={{ opacity: frame.falloff }} />
        <motion.div className="office-door__shade" style={{ opacity: frame.shade }} />
        <div className="office-door__arris" />
      </div>
      <PullHandle frame={frame} />
    </motion.div>
  );
};
