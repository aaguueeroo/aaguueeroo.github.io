import { motion } from "framer-motion";
import { DoorFrameValues } from "../useDoorFrame";

interface NameplateProps {
  frame: DoorFrameValues;
}

/**
 * A solid satin-bronze plate on hidden standoffs, its edges bevelled and polished, the lettering
 * engraved and filled in black. Its brushing catches the lights as upright streaks that slide
 * across it as the door turns. The words are real text.
 */
export const Nameplate = ({ frame }: NameplateProps) => (
  <div className="office-plate">
    <div className="office-plate__face">
      <motion.div
        className="office-plate__glint"
        style={{ x: frame.plateGlintX, opacity: frame.plateGlintOpacity }}
      />
      <motion.div
        className="office-plate__glint office-plate__glint--window"
        style={{ x: frame.plateWindowGlintX, opacity: frame.plateWindowGlintOpacity }}
      />
      <h1 className="office-plate__name">Hulia Agüero</h1>
      <span className="office-plate__rule" aria-hidden="true" />
      <p className="office-plate__role">Tireless Builder</p>
    </div>
  </div>
);
