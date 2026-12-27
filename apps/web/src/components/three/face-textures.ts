// Textures for the WebGL stack. Paper faces come from the same SVG art as the CSS stacks
// (stack/faces.ts), rasterised through a blob: URL (allowed by img-src blob:) onto a canvas; the
// person's own file gets its photo or video frame, or a file-type face with its name drawn in the
// site's fonts. Phantom outlines and the soft shadows are drawn here too, so the scene needs no
// image files at all.

import { fileTypeBlock } from "@/components/stack/faces"
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, type Texture } from "three"
import type { Thumbnail } from "./file-facts"

/** The dash-double-dot phantom line of the drawings (stroke-dasharray 12 3 1.5 3 1.5 3, 1.5 px) */
const PHANTOM_DASH = [12, 3, 1.5, 3, 1.5, 3]
const PHANTOM_WIDTH = 1.5

/** Canvas size for a face of w × h scene units with the given long side in pixels */
export function faceCanvasSize(w: number, h: number, longSide: number) {
  const scale = longSide / Math.max(w, h)
  return { width: Math.round(w * scale), height: Math.round(h * scale) }
}

function canvas(width: number, height: number) {
  const c = document.createElement("canvas")
  c.width = width
  c.height = height
  return c
}

/** SVG markup to a canvas of exactly width × height pixels */
export async function rasterizeSvg(svg: string, width: number, height: number): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }))
  try {
    const img = new Image(width, height)
    img.decoding = "async"
    img.src = url
    await img.decode()
    const c = canvas(width, height)
    const ctx = c.getContext("2d")!
    ctx.drawImage(img, 0, 0, width, height)
    return c
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** A mipmapped sRGB texture from a canvas (or bitmap); anisotropy per tier */
export function toTexture(source: HTMLCanvasElement | ImageBitmap, anisotropy: number, mipmaps = true): Texture {
  const texture = new CanvasTexture(source)
  texture.colorSpace = SRGBColorSpace
  texture.generateMipmaps = mipmaps
  texture.minFilter = mipmaps ? LinearMipmapLinearFilter : LinearFilter
  texture.magFilter = LinearFilter
  texture.anisotropy = anisotropy
  texture.needsUpdate = true
  return texture
}

/**
 * The phantom outline on a transparent canvas. `pxPerUnit` is the texture's resolution and
 * `screenPxPerUnit` roughly how large the face is drawn, so the dashes keep their printed size.
 */
export function phantomCanvas(w: number, h: number, longSide: number, screenPxPerUnit: number, color: string) {
  const size = faceCanvasSize(w, h, longSide)
  const c = canvas(size.width, size.height)
  const ctx = c.getContext("2d")!
  const k = size.width / w / screenPxPerUnit
  const lw = PHANTOM_WIDTH * k
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.setLineDash(PHANTOM_DASH.map((d) => d * k))
  ctx.lineCap = "butt"
  ctx.strokeRect(lw / 2, lw / 2, size.width - lw, size.height - lw)
  return c
}

/** A soft round shadow: rgba(0,0,0,.55) in the middle fading to nothing at the rim */
export function blobCanvas(size = 256) {
  const c = canvas(size, size)
  const ctx = c.getContext("2d")!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, "rgba(0,0,0,0.55)")
  g.addColorStop(0.35, "rgba(0,0,0,0.36)")
  g.addColorStop(0.7, "rgba(0,0,0,0.1)")
  g.addColorStop(1, "rgba(0,0,0,0)")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return c
}

/**
 * The contact shadow under one standing sheet: even along the sheet's width with soft ends, and a
 * Gaussian across its thickness. A plain radial blob would leave the sheet's corners floating.
 */
export function contactCanvas(width = 256, height = 64) {
  const c = canvas(width, height)
  const ctx = c.getContext("2d")!
  const img = ctx.createImageData(width, height)
  const d = img.data
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height - 0.5
    const across = Math.exp(-(v * v) / (2 * 0.16 * 0.16))
    for (let x = 0; x < width; x++) {
      const u = Math.abs((x + 0.5) / width - 0.5) * 2
      const along = u < 0.7 ? 1 : Math.max(0, 1 - (u - 0.7) / 0.3) ** 2
      const i = (y * width + x) * 4
      d[i] = d[i + 1] = d[i + 2] = 0
      d[i + 3] = Math.round(255 * 0.55 * across * along)
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

/** The font stack the site loads for a CSS variable such as --ff-display */
function fontFamily(variable: string, fallback: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim()
  return value || fallback
}

/**
 * The face of the person's own file. A picture fills it like a print; anything else gets the
 * file-type face (rectangles only) with the extension and the file name drawn on top with the
 * site's own fonts, after they have loaded. User text never enters an SVG string.
 */
export async function fileFaceCanvas(options: {
  w: number
  h: number
  longSide: number
  thumbnail: Thumbnail | null
  /** SVG of the file-type face, from stack/faces.ts; used when there is no thumbnail */
  backgroundSvg: string | null
  extension: string
  name: string
}): Promise<HTMLCanvasElement> {
  const { width, height } = faceCanvasSize(options.w, options.h, options.longSide)
  const c = canvas(width, height)
  const ctx = c.getContext("2d")!
  ctx.fillStyle = "#F3F1EA"
  ctx.fillRect(0, 0, width, height)

  if (options.thumbnail) {
    const t = options.thumbnail
    const scale = Math.max(width / t.width, height / t.height)
    const dw = t.width * scale
    const dh = t.height * scale
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(t, (width - dw) / 2, (height - dh) / 2, dw, dh)
    return c
  }

  if (options.backgroundSvg) {
    const bg = await rasterizeSvg(options.backgroundSvg, width, height)
    ctx.drawImage(bg, 0, 0)
  }

  const display = fontFamily("--ff-display", "system-ui, sans-serif")
  const text = fontFamily("--ff-text", "system-ui, sans-serif")
  // the face is drawn 300 units wide; the type goes inside its ink block and the name sits above it
  const unit = width / 300
  const block = fileTypeBlock(height / unit)
  const extSize = Math.round(block.h * 0.68 * unit)
  const nameSize = Math.round(15 * unit)
  try {
    await Promise.all([document.fonts.load(`760 ${extSize}px ${display}`), document.fonts.load(`600 ${nameSize}px ${text}`)])
  } catch {
    // a font that fails to load still leaves the fallback face, which is fine for a label
  }
  const left = block.x * unit
  const room = block.w * unit
  ctx.fillStyle = "#F3F1EA"
  ctx.textBaseline = "middle"
  ctx.font = `760 ${extSize}px ${display}`
  ctx.fillText(options.extension.slice(0, 5), left + 14 * unit, (block.y + block.h * 0.53) * unit, room - 28 * unit)

  ctx.font = `600 ${nameSize}px ${text}`
  ctx.fillStyle = "#4A4943"
  ctx.textBaseline = "alphabetic"
  const name = options.name.length > 48 ? `${options.name.slice(0, 45)}…` : options.name
  ctx.fillText(name, left, (block.y - 11) * unit, room)
  return c
}
