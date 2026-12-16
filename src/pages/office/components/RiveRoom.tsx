import { useEffect, useRef, useState } from "react";
import { Room, startRoom } from "../riveRoom";
import { RoomLayer, roomPicture } from "../roomPictures";

interface RiveRoomProps {
  /** Whether the door is open: the room plays only then, and rests as a still frame otherwise. */
  awake: boolean;
}

const Picture = ({ layer, hidden = false }: { layer: RoomLayer; hidden?: boolean }) => (
  <img
    {...roomPicture(layer)}
    className={hidden ? "office-room__layer office-room__layer--hidden" : "office-room__layer"}
    data-layer={layer}
    alt=""
    draggable={false}
    decoding="async"
  />
);

/**
 * The office behind the door, in three layers: a picture of everything behind the plants and the
 * desk lamp, the plants and the lamp themselves, live in Rive, and a picture of everything in
 * front of them. Until the live ones are drawn, a still picture of them stands in. Loading starts
 * as soon as the page has, while the visitor is still at the door.
 */
export const RiveRoom = ({ awake }: RiveRoomProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const roomRef = useRef<Room | null>(null);
  const awakeRef = useRef(awake);
  const [live, setLive] = useState(false);

  useEffect(() => {
    awakeRef.current = awake;
    roomRef.current?.setAwake(awake);
  }, [awake]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;

    const start = () => {
      startRoom(canvas, () => {
        if (!cancelled) setLive(true);
      })
        .then((room) => {
          if (cancelled) return room.stop();
          roomRef.current = room;
          room.setAwake(awakeRef.current);
        })
        // Without the engine the still pictures stay.
        .catch(() => {});
    };

    // The door's own pictures come first.
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener("load", start);
      roomRef.current?.stop();
      roomRef.current = null;
    };
  }, []);

  return (
    <div
      className="office-room"
      role="img"
      aria-label="Julia's office: a walnut desk by a window over the city, a library, a sofa, an armchair and two plants"
    >
      <Picture layer="back" />
      <Picture layer="live" hidden={live} />
      <canvas ref={canvasRef} className={live ? "office-room__live office-room__live--shown" : "office-room__live"} />
      <Picture layer="front" />
    </div>
  );
};
