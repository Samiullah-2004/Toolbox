// Watermark & Page Numbers: works out what is written on each page and where, once, so the preview on
// screen and the finished PDF always agree. Places are in points from the top-left of the page as a
// person sees it, whatever way the page is turned inside the file.

import type { PDFFont, PDFImage } from "pdf-lib"
import { PdfEngineError } from "@/lib/pdf/engine"
import { openPdf } from "@/lib/pdf/pdfjs"
import { openForEditing } from "@/lib/pdf/sign"

export type Spot = "top-left" | "top" | "top-right" | "bottom-left" | "bottom" | "bottom-right"

export interface WordsSettings {
  text: string
  /** once across the middle, again and again all over, or small in one spot */
  place: "across" | "tile" | Spot
  /** in points; null = the size that suits the page */
  size: number | null
  colour: string
  /** 0 (can't be seen) to 1 (solid) */
  strength: number
  /** degrees, rising to the right */
  angle: number
}

export const numberStyles = {
  plain: (n: number) => `${n}`,
  page: (n: number) => `Page ${n}`,
  of: (n: number, last: number) => `${n} / ${last}`,
  "page-of": (n: number, last: number) => `Page ${n} of ${last}`,
}

export interface NumberSettings {
  spot: Spot
  style: keyof typeof numberStyles
  /** the number on the first numbered page */
  start: number
  /** a cover has no number, and the page after it gets the first one */
  skipCover: boolean
  size: number
  colour: string
}

export interface StampSettings {
  words: WordsSettings | null
  numbers: NumberSettings | null
  /** page numbers in the file, in order, that get anything at all */
  pages: number[]
}

/** One piece of writing: its middle point, and how it looks */
export interface Mark {
  text: string
  x: number
  y: number
  size: number
  angle: number
  colour: string
  strength: number
}

/** Width of a text at size 1 */
type Measure = (text: string) => number

const EDGE = 28
const MOST_TILES = 400

export const isSpot = (place: WordsSettings["place"]): place is Spot => place !== "across" && place !== "tile"

/** The size used while the person hasn't picked one */
export function suitableSize(page: { width: number; height: number }, words: Pick<WordsSettings, "text" | "place" | "angle">, measure: Measure) {
  const short = Math.min(page.width, page.height)
  const width = measure(words.text) || 1
  if (isSpot(words.place)) return Math.max(5, Math.min(11, (page.width - 2 * EDGE) / width))
  if (words.place === "tile") return Math.min(short / 20, short / 3 / width)
  // the longest line at this angle that stays on the page
  const turn = (Math.abs(words.angle) * Math.PI) / 180
  const room = Math.min(page.width / Math.max(0.01, Math.cos(turn)), page.height / Math.max(0.01, Math.sin(turn)))
  return Math.max(6, Math.min(short / 5, (room * 0.72) / width))
}

function inSpot(spot: Spot, page: { width: number; height: number }, width: number, size: number, line: number) {
  const fromEdge = EDGE + size / 2 + line
  return {
    x: spot.endsWith("left") ? EDGE + width / 2 : spot.endsWith("right") ? page.width - EDGE - width / 2 : page.width / 2,
    y: spot.startsWith("top") ? fromEdge : page.height - fromEdge,
  }
}

export function marksFor(pageNumber: number, page: { width: number; height: number }, { words, numbers, pages }: StampSettings, measure: Measure): Mark[] {
  const at = pages.indexOf(pageNumber)
  if (at < 0) return []
  const marks: Mark[] = []
  const numbered = numbers && !(numbers.skipCover && at === 0)

  if (words?.text.trim()) {
    const text = words.text.trim()
    const size = words.size ?? suitableSize(page, { ...words, text }, measure)
    const width = measure(text) * size
    const look = { text, size, colour: words.colour, strength: words.strength }
    if (isSpot(words.place)) {
      // a number in the same spot keeps the edge, and the words go one line further in
      const line = numbered && numbers.spot === words.place ? numbers.size * 1.5 : 0
      marks.push({ ...look, angle: 0, ...inSpot(words.place, page, width, size, line) })
    } else if (words.place === "across") {
      marks.push({ ...look, angle: words.angle, x: page.width / 2, y: page.height / 2 })
    } else {
      // rows along the writing's own direction, every second one moved half a step, out to the corners
      const turn = (words.angle * Math.PI) / 180
      const reach = Math.hypot(page.width, page.height) / 2
      let across = width + size * 3
      let down = size * 5
      const count = ((2 * reach) / across + 1) * ((2 * reach) / down + 1)
      const spread = Math.max(1, Math.sqrt(count / MOST_TILES))
      across *= spread
      down *= spread
      for (let row = -Math.ceil(reach / down); row * down <= reach; row++) {
        for (let column = -Math.ceil(reach / across) - 1; column * across <= reach + across; column++) {
          const along = (column + (row % 2 ? 0.5 : 0)) * across
          const x = page.width / 2 + along * Math.cos(turn) + row * down * Math.sin(turn)
          const y = page.height / 2 - along * Math.sin(turn) + row * down * Math.cos(turn)
          const half = width / 2 + size
          if (x > -half && x < page.width + half && y > -half && y < page.height + half) marks.push({ ...look, angle: words.angle, x, y })
        }
      }
    }
  }

  if (numbered) {
    const skipped = numbers.skipCover ? 1 : 0
    const last = numbers.start + pages.length - 1 - skipped
    const text = numberStyles[numbers.style](numbers.start + at - skipped, last)
    marks.push({ text, size: numbers.size, angle: 0, colour: numbers.colour, strength: 1, ...inSpot(numbers.spot, page, measure(text) * numbers.size, numbers.size, 0) })
  }
  return marks
}

// ---- drawing ----

/** Helvetica is built into every PDF reader; Arial has the same letter widths */
export const screenFont = (size: number) => `${size}px Helvetica, Arial, sans-serif`

/** How far the writing's baseline sits under its middle, as a part of its size */
const BASELINE = 0.36

let ruler: CanvasRenderingContext2D | null = null
export function measureOnScreen(text: string) {
  ruler ??= document.createElement("canvas").getContext("2d")!
  ruler.font = screenFont(100)
  return ruler.measureText(text).width / 100
}

/** Draws the marks on a canvas that shows the page at `scale` pixels to a point */
export function drawMarks(context: CanvasRenderingContext2D, marks: Mark[], scale: number) {
  context.textAlign = "center"
  for (const mark of marks) {
    context.save()
    context.translate(mark.x * scale, mark.y * scale)
    context.rotate((-mark.angle * Math.PI) / 180)
    context.globalAlpha = mark.strength
    context.fillStyle = mark.colour
    context.font = screenFont(mark.size * scale)
    context.fillText(mark.text, 0, mark.size * scale * BASELINE)
    context.restore()
  }
}

/** Words Helvetica has no letters for (Arabic, Chinese, emoji) are drawn by the browser and added as a picture */
async function asPicture(text: string, colour: string) {
  const size = 160
  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d")!
  canvas.width = Math.max(1, Math.min(8000, Math.ceil(measureOnScreen(text) * size)))
  canvas.height = size * 2
  context.font = screenFont(size)
  context.textAlign = "center"
  context.fillStyle = colour
  context.fillText(text, canvas.width / 2, size + size * BASELINE, canvas.width)
  return canvas.toDataURL("image/png")
}

export async function stampPdf(file: File, settings: StampSettings, signal: AbortSignal, onProgress: (fraction: number) => void): Promise<Uint8Array> {
  const { degrees, rgb, StandardFonts } = await import("pdf-lib")
  const preview = await openPdf(file)
  const pdf = await openForEditing(file, preview.numPages, signal)
  signal.throwIfAborted()
  try {
    const font: PDFFont = await pdf.embedFont(StandardFonts.Helvetica)
    const writable = (text: string) => {
      try {
        font.encodeText(text)
        return true
      } catch {
        return false
      }
    }
    const measure: Measure = (text) => (writable(text) ? font.widthOfTextAtSize(text, 1) : measureOnScreen(text))
    const pictures = new Map<string, PDFImage>()

    for (const [i, number] of settings.pages.entries()) {
      signal.throwIfAborted()
      const viewport = (await preview.getPage(number)).getViewport({ scale: 1 })
      const page = pdf.getPage(number - 1)
      for (const mark of marksFor(number, viewport, settings, measure)) {
        const turn = (mark.angle * Math.PI) / 180
        const along = [Math.cos(turn), -Math.sin(turn)]
        const down = [Math.sin(turn), Math.cos(turn)]
        /** a point of the writing, in points along it and below its middle, in the PDF's own coordinates */
        const point = (right: number, below: number) => viewport.convertToPdfPoint(mark.x + along[0] * right + down[0] * below, mark.y + along[1] * right + down[1] * below)
        const text = writable(mark.text)
        const half = (measure(mark.text) * mark.size) / 2
        const [x, y] = point(-half, text ? mark.size * BASELINE : mark.size)
        const [endX, endY] = point(half, text ? mark.size * BASELINE : mark.size)
        // some files measure in larger units than points: everything is scaled by the same amount
        const unit = Math.hypot(endX - x, endY - y) / (half * 2 || 1)
        const place = { x, y, rotate: degrees((Math.atan2(endY - y, endX - x) * 180) / Math.PI), opacity: mark.strength }
        if (text) {
          const value = parseInt(mark.colour.slice(1), 16)
          page.drawText(mark.text, { ...place, size: mark.size * unit, font, color: rgb((value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255) })
        } else {
          const key = mark.colour + mark.text
          const picture = pictures.get(key) ?? (await pdf.embedPng(await asPicture(mark.text, mark.colour)))
          pictures.set(key, picture)
          page.drawImage(picture, { ...place, width: half * 2 * unit, height: mark.size * 2 * unit })
        }
      }
      onProgress(((i + 1) / settings.pages.length) * 0.9)
    }
    return await pdf.save()
  } catch (error) {
    signal.throwIfAborted()
    console.error(error)
    throw new PdfEngineError("The words couldn't be added to this PDF. Please try again.")
  }
}
