import back1536 from "../../assets/images/office/room-back-1536.webp";
import back2304 from "../../assets/images/office/room-back-2304.webp";
import back3072 from "../../assets/images/office/room-back-3072.webp";
import front1536 from "../../assets/images/office/room-front-1536.webp";
import front2304 from "../../assets/images/office/room-front-2304.webp";
import front3072 from "../../assets/images/office/room-front-3072.webp";
import live1536 from "../../assets/images/office/room-live-1536.webp";
import live2304 from "../../assets/images/office/room-live-2304.webp";
import live3072 from "../../assets/images/office/room-live-3072.webp";

/**
 * The still parts of the room, rendered from the Rive file into pictures:
 * - `back`: everything behind the plants and the lamp (walls, window, library, floor lamp, rug),
 *   plus the patch of desk under the lamp.
 * - `front`: everything in front of them (sofa, armchair, coffee table, desk and desk chair, the
 *   desk's gadgets, the visitor chairs), except that patch of desk.
 * - `live`: the plants and the lamp at rest, shown until the live ones are drawn.
 * Each is 3:2 like the artboard, in three widths.
 */
export type RoomLayer = "back" | "front" | "live";

const WIDTHS = [1536, 2304, 3072] as const;

const FILES: Record<RoomLayer, readonly string[]> = {
  back: [back1536, back2304, back3072],
  front: [front1536, front2304, front3072],
  live: [live1536, live2304, live3072],
};

/** The room fills the view and keeps its 3:2, so it is as wide as the view, or 1.5 times its height. */
export const ROOM_PICTURE_SIZES = "max(100vw, 150vh)";

export const roomPicture = (layer: RoomLayer) => ({
  src: FILES[layer][0],
  srcSet: FILES[layer].map((file, i) => `${file} ${WIDTHS[i]}w`).join(", "),
  sizes: ROOM_PICTURE_SIZES,
});
