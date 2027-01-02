// The geometry of Crop & Rotate: where the crop box may go, and how the turned, flipped and straightened
// picture is drawn. The preview and the saved file use the same drawing, so they always agree.

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface Size {
  width: number
  height: number
}

export interface Turned {
  /** quarter turns to the right */
  turns: number
  flipX: boolean
  flipY: boolean
  /** fine turning in degrees, -45 to 45 */
  tilt: number
}

export const unturned: Turned = { turns: 0, flipX: false, flipY: false, tilt: 0 }

/** Which side or corner is being dragged: "n", "se", ... */
export type Handle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw"

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)
const quarter = (turns: number) => ((turns % 4) + 4) % 4

/** The picture's size after its quarter turns */
export function frameOf(picture: Size, { turns }: Pick<Turned, "turns">): Size {
  return quarter(turns) % 2 ? { width: picture.height, height: picture.width } : picture
}

/** One more quarter turn of what is on screen. A mirrored picture turns the other way inside, so this looks right in both. */
export function turn(now: Turned, direction: 1 | -1): Turned {
  return { ...now, turns: quarter(now.turns + (now.flipX !== now.flipY ? -direction : direction)) }
}

/** How much a tilted picture must grow so no empty corner shows inside its frame */
export function coverScale({ width, height }: Size, tilt: number) {
  const angle = (Math.abs(tilt) * Math.PI) / 180
  return Math.max((width * Math.cos(angle) + height * Math.sin(angle)) / width, (width * Math.sin(angle) + height * Math.cos(angle)) / height)
}

type Drawable = CanvasImageSource & Size

/** Draws the picture turned, so that its frame fills 0,0 to frame size times `scale` */
export function drawTurned(
  context: Pick<CanvasRenderingContext2D, "save" | "restore" | "translate" | "rotate" | "scale" | "drawImage">,
  picture: Drawable,
  turned: Turned,
  scale = 1
) {
  const frame = frameOf(picture, turned)
  const grow = coverScale(frame, turned.tilt) * scale
  context.save()
  context.translate((frame.width * scale) / 2, (frame.height * scale) / 2)
  context.rotate((turned.tilt * Math.PI) / 180)
  context.scale(grow * (turned.flipX ? -1 : 1), grow * (turned.flipY ? -1 : 1))
  context.rotate((quarter(turned.turns) * Math.PI) / 2)
  context.drawImage(picture, -picture.width / 2, -picture.height / 2)
  context.restore()
}

/** The largest box of this shape, in the middle. No ratio: the whole frame. */
export function largestBox(frame: Size, ratio: number | null): Box {
  if (!ratio) return { x: 0, y: 0, w: frame.width, h: frame.height }
  const w = Math.min(frame.width, frame.height * ratio)
  const h = w / ratio
  return { x: (frame.width - w) / 2, y: (frame.height - h) / 2, w, h }
}

/** The smallest useful crop: 16 pixels, or the whole side of a tiny picture */
const smallest = (side: number) => Math.min(16, side)

export function moveBox(box: Box, dx: number, dy: number, frame: Size): Box {
  return { ...box, x: clamp(box.x + dx, 0, frame.width - box.w), y: clamp(box.y + dy, 0, frame.height - box.h) }
}

/** Drags a side or corner; the opposite one stays where it is. With a ratio, the other side follows. */
export function resizeBox(box: Box, handle: Handle, dx: number, dy: number, ratio: number | null, frame: Size): Box {
  const east = handle.includes("e")
  const west = handle.includes("w")
  const north = handle.includes("n")
  const south = handle.includes("s")
  const right = box.x + box.w
  const bottom = box.y + box.h
  // how far the box can grow from the side that stays put (from its middle, when only one side is dragged)
  const roomX = east ? frame.width - box.x : west ? right : 2 * Math.min(box.x + box.w / 2, frame.width - box.x - box.w / 2)
  const roomY = south ? frame.height - box.y : north ? bottom : 2 * Math.min(box.y + box.h / 2, frame.height - box.y - box.h / 2)
  const wantedW = box.w + (east ? dx : west ? -dx : 0)
  const wantedH = box.h + (south ? dy : north ? -dy : 0)

  let w: number
  let h: number
  if (!ratio) {
    w = east || west ? clamp(wantedW, smallest(frame.width), roomX) : box.w
    h = north || south ? clamp(wantedH, smallest(frame.height), roomY) : box.h
  } else {
    // a corner follows the finger's larger movement; a side leads on its own
    const lead = east || west ? (north || south ? Math.max(wantedW, wantedH * ratio) : wantedW) : wantedH * ratio
    const most = Math.min(roomX, roomY * ratio)
    w = clamp(lead, Math.min(Math.max(smallest(frame.width), smallest(frame.height) * ratio), most), most)
    h = w / ratio
  }
  return {
    x: west ? right - w : east ? box.x : box.x + (box.w - w) / 2,
    y: north ? bottom - h : south ? box.y : box.y + (box.h - h) / 2,
    w,
    h,
  }
}

/** A typed width or height. The box keeps its middle where it can, and never leaves the picture. */
export function sizeBox(box: Box, side: "w" | "h", value: number, ratio: number | null, frame: Size): Box {
  let w = side === "w" ? value : ratio ? value * ratio : box.w
  let h = side === "h" ? value : ratio ? value / ratio : box.h
  const fit = ratio ? Math.min(1, frame.width / w, frame.height / h) : 1
  w = Math.min(w * fit, frame.width)
  h = Math.min(h * fit, frame.height)
  return moveBox({ x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h }, 0, 0, frame)
}

/** Whole pixels for the saved file */
export function wholePixels(box: Box, frame: Size): Box {
  const w = clamp(Math.round(box.w), 1, frame.width)
  const h = clamp(Math.round(box.h), 1, frame.height)
  return { w, h, x: clamp(Math.round(box.x), 0, frame.width - w), y: clamp(Math.round(box.y), 0, frame.height - h) }
}
