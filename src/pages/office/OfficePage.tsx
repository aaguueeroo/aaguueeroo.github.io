import { motion, useMotionValueEvent, useReducedMotion } from "framer-motion";
import { CSSProperties, RefObject, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { Door } from "./components/Door";
import { RiveRoom } from "./components/RiveRoom";
import { roomAwake } from "./riveRoom";
import { sceneGeometry } from "./scene";
import { useDoorFrame } from "./useDoorFrame";
import { useDoorGesture } from "./useDoorGesture";
import { useKnocking } from "./useKnocking";
import "./office.css";

/** The plate's typeface, cut down to the letters it uses. */
const PLATE_FONT =
  "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&display=swap&text=" +
  encodeURIComponent("HULIAGÜEROTSBDhuliagüerotsbd ");

/** The size of the screen the scene is framed for, kept up to date. */
const useViewSize = (ref: RefObject<HTMLElement>) => {
  const [size, setSize] = useState({ width: 1280, height: 800 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const width = element.clientWidth || window.innerWidth;
      const height = element.clientHeight || window.innerHeight;
      setSize((current) => (current.width === width && current.height === height ? current : { width, height }));
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
};

const OfficePage = () => {
  const surfaceRef = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion() ?? false;
  const { width, height } = useViewSize(surfaceRef);
  const geometry = useMemo(() => sceneGeometry(width, height), [width, height]);
  const { progress, open } = useDoorGesture(surfaceRef, reducedMotion);
  const frame = useDoorFrame(progress, geometry, reducedMotion);
  const rattle = useKnocking(surfaceRef, progress, open, reducedMotion);
  // The room plays only once the door is open; while it swings, the room is a still frame.
  const [awake, setAwake] = useState(() => roomAwake(false, progress.get()));
  useMotionValueEvent(progress, "change", (value) => setAwake((was) => roomAwake(was, value)));

  const viewStyle = {
    "--m": `${geometry.metre}px`,
    perspective: `${geometry.perspective}px`,
  } as CSSProperties;

  return (
    <>
      <Helmet>
        <title>The office - Hulia Agüero</title>
        <meta name="robots" content="noindex" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={PLATE_FONT} />
      </Helmet>
      <main className="office" ref={surfaceRef}>
        <div className="office__view" style={viewStyle}>
          <motion.div className="office__room" style={{ scale: frame.roomScale }}>
            <RiveRoom awake={awake} />
          </motion.div>
          <motion.div className="office__glare" style={{ opacity: frame.roomGlare }} />
          <motion.div className="office__scene" style={{ z: frame.stepIn }}>
            <Door frame={frame} rattle={rattle} />
          </motion.div>
          <motion.div className="office__vignette" style={{ opacity: frame.vignette }} />
          <motion.div className="office__hint" style={{ opacity: frame.hintOpacity, visibility: frame.hintVisibility }}>
            <span className="office__cue">
              <span className="office__cue-fine">Scroll or knock to open</span>
              <span className="office__cue-touch">Swipe up or knock to open</span>
            </span>
            <button type="button" className="office__enter" onClick={open}>
              Enter the office
            </button>
          </motion.div>
          <Link className="office__back" to="/">
            Back to the portfolio
          </Link>
        </div>
      </main>
    </>
  );
};

export default OfficePage;
