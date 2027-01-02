// Convert Image, the part without a browser: the formats it can write, the two that are simple enough to
// write by hand (ICO and BMP), the SVG file around traced shapes, and how large the result will be.

import { FriendlyError } from "@/lib/errors"
import type { TraceOptions } from "@/lib/image/vtracer"

export type PictureFormat = "png" | "jpg" | "webp" | "avif" | "svg" | "ico" | "bmp"

export const pictureFormats: Record<PictureFormat, { title: string; type: string; text: string; hasQuality?: boolean; seeThrough?: boolean }> = {
  png: { title: "PNG", type: "image/png", text: "Every detail kept, see-through parts too", seeThrough: true },
  jpg: { title: "JPG", type: "image/jpeg", text: "Small photos that open anywhere", hasQuality: true },
  webp: { title: "WebP", type: "image/webp", text: "Smaller than JPG, for websites", hasQuality: true, seeThrough: true },
  avif: { title: "AVIF", type: "image/avif", text: "The smallest, for new browsers", hasQuality: true, seeThrough: true },
  svg: { title: "SVG", type: "image/svg+xml", text: "Shapes that stay sharp at any size", seeThrough: true },
  ico: { title: "ICO", type: "image/x-icon", text: "An icon for a website or Windows", seeThrough: true },
  bmp: { title: "BMP", type: "image/bmp", text: "For old programs and machines" },
}

/* ---------- Size ---------- */

export type OutputSize = { kind: "percent"; value: number } | { kind: "width"; value: number }

/** Phones and older laptops run out of memory above this many pixels (8000 × 8000) */
export const MAX_PIXELS = 64_000_000

export function outputSize(width: number, height: number, size: OutputSize) {
  const scale = size.kind === "percent" ? size.value / 100 : size.value / width
  const result = { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
  if (result.width * result.height > MAX_PIXELS || Math.max(result.width, result.height) > 16_000) {
    throw new FriendlyError(`${result.width} × ${result.height} pixels is too big for a browser. Choose a smaller size.`)
  }
  return result
}

/* ---------- Picture to shapes ---------- */

export type TraceStyle = "logo" | "photo" | "ink"

export interface TraceSettings {
  style: TraceStyle
  /** 1 (simple) to 5 (every small part) */
  detail: number
  /** most colours to use (not for "ink", which has one) */
  colours: number
  corners: "smooth" | "sharp"
  /** "ink": how dark a spot must be to count, 1 (only black) to 99 (nearly everything) */
  darkness: number
  /** make a plain background see-through */
  clearBackground: boolean
}

export const defaultTrace: TraceSettings = { style: "logo", detail: 3, colours: 16, corners: "smooth", darkness: 50, clearBackground: false }

/** The longest side each style is traced at. Shapes have no pixels, so this changes the detail, not the sharpness. */
const traceLimit: Record<TraceStyle, number> = { logo: 1600, photo: 900, ink: 2000 }

/**
 * The size a picture is traced at. Big ones are made smaller (a full 12-megapixel photo takes most of a
 * minute and gives a file no program opens quickly); small ones are doubled, which rounds their edges better.
 */
export function traceSize(width: number, height: number, style: TraceStyle) {
  const longest = Math.max(width, height)
  const scale = Math.min(traceLimit[style] / longest, longest < 800 ? 2 : 1)
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** Our few plain choices as the tracer's own numbers */
export function traceOptions({ style, detail, colours, corners, darkness }: TraceSettings): TraceOptions {
  const step = Math.min(5, Math.max(1, Math.round(detail))) - 1
  const shared: TraceOptions = {
    mode: corners === "smooth" ? "spline" : "polygon",
    hierarchical: "stacked",
    cornerThreshold: 60,
    pathPrecision: 2,
    optimize: 1,
  }
  if (style === "ink") {
    return { ...shared, clustering: "bw", binaryThreshold: Math.round((darkness * 255) / 100), filterSpeckle: [16, 9, 5, 3, 1][step] }
  }
  if (style === "photo") {
    return { ...shared, preset: "photo", filterSpeckle: [20, 14, 9, 6, 3][step], layerDifference: [64, 48, 32, 24, 16][step], maxColors: colours }
  }
  return { ...shared, preset: "poster", filterSpeckle: [18, 10, 6, 4, 2][step], maxColors: colours }
}

/**
 * Makes a plain background see-through: starting from the edges, every pixel close to the colour of the
 * corners goes, until something different is met. White inside the drawing (a letter O) stays.
 * Returns false, and changes nothing, when the corners don't agree on one colour.
 */
export function clearPlainBackground(pixels: Uint8ClampedArray, width: number, height: number, tolerance = 36): boolean {
  const corners = [0, width - 1, (height - 1) * width, height * width - 1].map((i) => i * 4)
  const [r, g, b] = [0, 1, 2].map((channel) => corners.map((i) => pixels[i + channel]).sort((x, y) => x - y)[1])
  const near = (i: number, limit: number) => pixels[i + 3] > 0 && Math.abs(pixels[i] - r) + Math.abs(pixels[i + 1] - g) + Math.abs(pixels[i + 2] - b) <= limit
  if (corners.filter((i) => near(i, tolerance)).length < 3) return false

  const gone = new Uint8Array(width * height)
  const queue = new Int32Array(width * height)
  let end = 0
  const visit = (at: number) => {
    if (gone[at] || !near(at * 4, tolerance)) return
    gone[at] = 1
    queue[end++] = at
  }
  for (let x = 0; x < width; x++) {
    visit(x)
    visit((height - 1) * width + x)
  }
  for (let y = 0; y < height; y++) {
    visit(y * width)
    visit(y * width + width - 1)
  }
  for (let start = 0; start < end; start++) {
    const at = queue[start]
    const x = at % width
    if (x > 0) visit(at - 1)
    if (x < width - 1) visit(at + 1)
    if (at >= width) visit(at - width)
    if (at < (height - 1) * width) visit(at + width)
  }
  for (let i = 0; i < end; i++) pixels[queue[i] * 4 + 3] = 0
  return true
}

/** The traced shapes as a file: shown at the picture's own size, and free to grow to any other */
export function finishSvg(traced: string, size: { width: number; height: number }) {
  const open = /<svg[^>]*>/.exec(traced)
  const box = open && /width="([\d.]+)"[^>]*height="([\d.]+)"/.exec(open[0])
  if (!open || !box) throw new Error("The tracer gave no SVG")
  const body = traced.slice(open.index + open[0].length)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${box[1]} ${box[2]}">${body.trim()}\n`
}

/* ---------- Opening SVG ---------- */

/** Width and height written in an SVG, in pixels ("20mm", "5in"); the viewBox when there are none */
export function svgSize(attributes: { width?: string | null; height?: string | null; viewBox?: string | null }): { width: number; height: number } {
  const perUnit: Record<string, number> = { "": 1, px: 1, pt: 96 / 72, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 }
  const length = (value?: string | null) => {
    const match = /^\s*([\d.]+(?:e[+-]?\d+)?)\s*([a-z]*)\s*$/i.exec(value ?? "")
    const factor = match ? perUnit[match[2].toLowerCase()] : undefined
    return match && factor ? Number(match[1]) * factor : 0
  }
  const box = (attributes.viewBox ?? "").trim().split(/[\s,]+/).map(Number)
  const [boxWidth, boxHeight] = box.length === 4 && box[2] > 0 && box[3] > 0 ? [box[2], box[3]] : [0, 0]
  let width = length(attributes.width)
  let height = length(attributes.height)
  const ratio = boxWidth ? boxWidth / boxHeight : 1
  if (!width && !height) [width, height] = boxWidth ? [boxWidth, boxHeight] : [300, 150]
  else if (!width) width = height * ratio
  else if (!height) height = width / ratio
  return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) }
}

/* ---------- Writing files by hand ---------- */

/** An .ico: a list of sizes, each holding a PNG (read by every browser, and Windows since Vista) */
export function writeIco(images: { size: number; png: Uint8Array }[]): Uint8Array {
  const head = 6 + images.length * 16
  const out = new Uint8Array(head + images.reduce((sum, image) => sum + image.png.length, 0))
  const view = new DataView(out.buffer)
  view.setUint16(2, 1, true) // an icon, not a cursor
  view.setUint16(4, images.length, true)
  let offset = head
  images.forEach(({ size, png }, i) => {
    const entry = 6 + i * 16
    out[entry] = out[entry + 1] = size % 256 // 256 is written as 0
    view.setUint16(entry + 4, 1, true)
    view.setUint16(entry + 6, 32, true)
    view.setUint32(entry + 8, png.length, true)
    view.setUint32(entry + 12, offset, true)
    out.set(png, offset)
    offset += png.length
  })
  return out
}

/** A 24-bit .bmp: rows from the bottom up, blue first, each row filled to a multiple of 4 bytes */
export function writeBmp(pixels: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const row = Math.ceil((width * 3) / 4) * 4
  const out = new Uint8Array(54 + row * height)
  const view = new DataView(out.buffer)
  out[0] = 0x42
  out[1] = 0x4d
  view.setUint32(2, out.length, true)
  view.setUint32(10, 54, true)
  view.setUint32(14, 40, true)
  view.setInt32(18, width, true)
  view.setInt32(22, height, true)
  view.setUint16(26, 1, true)
  view.setUint16(28, 24, true)
  view.setUint32(34, row * height, true)
  view.setInt32(38, 3780, true) // 96 dots per inch
  view.setInt32(42, 3780, true)
  for (let y = 0; y < height; y++) {
    let at = 54 + (height - 1 - y) * row
    for (let i = y * width * 4, end = i + width * 4; i < end; i += 4) {
      out[at++] = pixels[i + 2]
      out[at++] = pixels[i + 1]
      out[at++] = pixels[i]
    }
  }
  return out
}
