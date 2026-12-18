import { motion } from "framer-motion";
import { DoorFrameValues } from "../useDoorFrame";

interface PullHandleProps {
  frame: DoorFrameValues;
}

/**
 * A tall round pull in satin bronze, standing off the door on two posts near its free edge. It
 * is just beyond the screen while the door is shut and sweeps into view as it opens.
 */
export const PullHandle = ({ frame }: PullHandleProps) => (
  <div className="office-pull" aria-hidden="true">
    <div className="office-pull__post office-pull__post--top" />
    <div className="office-pull__post office-pull__post--bottom" />
    <motion.div className="office-pull__bar" style={{ rotateY: frame.facing }}>
      <motion.div className="office-pull__shade" style={{ opacity: frame.shade }} />
    </motion.div>
  </div>
);
