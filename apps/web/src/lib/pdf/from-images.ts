// Images to PDF: one page per picture. A JPG goes in as it is when that is possible, so the picture loses
// nothing (only hidden details, like where a photo was taken, are left out); everything else is drawn once and stored as JPG or PNG.

import { ImageError } from "@/lib/image/image"
import { openPicture } from "@/lib/image/open"

export type PageSize = "a4" | "letter" | "picture"
export type PageDirection = "auto" | "portrait" | "landscape"
export type PageMargin = "none" | "small" | "wide"

export interface PageSettings {
  size: PageSize
  direction: PageDirection
  margin: PageMargin
  /** "best" keeps every pixel; "small" makes pictures at most 1600 pixels long, sharp enough to read and print */
  quality: "best" | "small"
}

/** In points: 72 to an inch */
const papers = { a4: [595.28, 841.89], letter: [612, 792] } as const
const margins: Record<PageMargin, number> = { none: 0, small: 28, wide: 56 }
const SMALL_SIDE = 1600

/** The page, and where the picture goes on it, for a picture of this shape */
export function layOut(picture: { width: number; height: number }, { size, direction, margin }: Omit<PageSettings, "quality">) {
  const edge = margins[margin]
  let page: { width: number; height: number }
  if (size === "picture") {
    // the page takes the picture's shape, as wide as an A4 page (or as tall, for a tall picture)
    const scale = Math.min((papers.a4[0] - 2 * edge) / Math.min(picture.width, picture.height), (papers.a4[1] - 2 * edge) / Math.max(picture.width, picture.height))
    page = { width: picture.width * scale + 2 * edge, height: picture.height * scale + 2 * edge }
  } else {
    const [short, long] = papers[size]
    const lying = direction === "landscape" || (direction === "auto" && picture.width > picture.height)
    page = lying ? { width: long, height: short } : { width: short, height: long }
  }
  const scale = Math.min((page.width - 2 * edge) / picture.width, (page.height - 2 * edge) / picture.height)
  const [width, height] = [picture.width * scale, picture.height * scale]
  return { page, picture: { x: (page.width - width) / 2, y: (page.height - height) / 2, width, height } }
}

/**
 * The size and turn written in a JPG, or null when it isn't a plain one. Phones store photos lying on
 * their side with a note saying how to turn them; a PDF doesn't read that note, so those are redrawn.
 */
export function jpegFacts(bytes: Uint8Array): { turned: boolean; colours: number } | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let turned = false
  for (let at = 2; at + 9 < bytes.length; ) {
    if (bytes[at] !== 0xff) return null
    const marker = bytes[at + 1]
    const length = view.getUint16(at + 2)
    if (marker === 0xe1 && String.fromCharCode(...bytes.subarray(at + 4, at + 8)) === "Exif") turned ||= exifTurn(view, at + 10, at + 2 + length) > 1
    // a "start of frame" marker holds the number of colours: 1 grey, 3 normal, 4 for printing
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { turned, colours: bytes[at + 9] }
    at += 2 + length
  }
  return null
}

/** The same JPG without its hidden details (where and when the photo was taken, the phone, notes). The picture itself isn't touched. */
export function withoutDetails(bytes: Uint8Array): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const kept = [bytes.subarray(0, 2)]
  let at = 2
  while (at + 4 <= bytes.length && bytes[at] === 0xff && bytes[at + 1] !== 0xda) {
    const end = at + 2 + view.getUint16(at + 2)
    // APP1 holds EXIF and XMP, APP13 holds captions, FE is a plain comment. Colour information stays.
    if (![0xe1, 0xed, 0xfe].includes(bytes[at + 1])) kept.push(bytes.subarray(at, end))
    at = end
  }
  kept.push(bytes.subarray(at))
  const out = new Uint8Array(kept.reduce((sum, part) => sum + part.length, 0))
  let to = 0
  for (const part of kept) {
    out.set(part, to)
    to += part.length
  }
  return out
}

function exifTurn(view: DataView, start: number, end: number) {
  if (start + 8 > end || end > view.byteLength) return 1
  const little = view.getUint16(start) === 0x4949
  const first = start + view.getUint32(start + 4, little)
  if (first + 2 > end) return 1
  const count = view.getUint16(first, little)
  for (let i = 0, at = first + 2; i < count && at + 12 <= end; i++, at += 12) if (view.getUint16(at, little) === 0x0112) return view.getUint16(at + 8, little)
  return 1
}

/**
 * What a PDF needs to know to hold a PNG's own data: PDF and PNG pack pixels the same way, so a plain
 * PNG needs no unpacking (which takes seconds for a big screenshot). Null when it isn't a plain one:
 * see-through, with a colour table, 16-bit, or interlaced.
 */
export function pngFacts(bytes: Uint8Array): { width: number; height: number; grey: boolean; data: Uint8Array } | null {
  if (bytes.length < 33 || bytes[0] !== 0x89 || bytes[1] !== 0x50) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const [depth, colour, , , interlaced] = bytes.subarray(24, 29)
  if (depth !== 8 || (colour !== 0 && colour !== 2) || interlaced) return null
  const parts: Uint8Array[] = []
  for (let at = 8; at + 12 <= bytes.length; ) {
    const length = view.getUint32(at)
    const name = String.fromCharCode(...bytes.subarray(at + 4, at + 8))
    if (name === "tRNS" || at + 12 + length > bytes.length) return null
    if (name === "IDAT") parts.push(bytes.subarray(at + 8, at + 8 + length))
    at += 12 + length
  }
  if (!parts.length) return null
  const data = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) {
    data.set(part, at)
    at += part.length
  }
  return { width: view.getUint32(16), height: view.getUint32(20), grey: colour === 0, data }
}

/** A picture ready for a PDF */
async function prepare(file: File, quality: PageSettings["quality"]) {
  const picture = await openPicture(file)
  try {
    const original = new Uint8Array(await file.arrayBuffer())
    const scale = quality === "small" ? Math.min(1, SMALL_SIDE / Math.max(picture.width, picture.height)) : 1
    const facts = jpegFacts(original)
    if (scale === 1 && quality === "best" && facts && !facts.turned && facts.colours === 3) {
      return { bytes: withoutDetails(original), kind: "jpg" as const, width: picture.width, height: picture.height }
    }
    if (scale === 1 && quality === "best" && pngFacts(original)) return { bytes: original, kind: "png" as const, width: picture.width, height: picture.height }
    // a drawing has no pixels of its own: give it enough to print sharply
    const grow = picture.drawing ? Math.min(8, 2400 / Math.max(picture.width, picture.height)) : scale
    const width = Math.max(1, Math.round(picture.width * grow))
    const height = Math.max(1, Math.round(picture.height * grow))
    const bitmap = await picture.pixels(width, height)
    const canvas = new OffscreenCanvas(width, height)
    // no see-through layer, so a PNG made from it is a plain one (see pngFacts)
    const context = canvas.getContext("2d", { alpha: false })!
    context.fillStyle = "#ffffff"
    context.fillRect(0, 0, width, height)
    context.drawImage(bitmap, 0, 0)
    bitmap.close()
    // drawings, screenshots and scans with few colours stay perfectly sharp as PNG; photos are far smaller as JPG
    const asPng = quality === "best" && (picture.drawing || picture.colours < 200) && !facts
    const blob = await canvas.convertToBlob(asPng ? { type: "image/png" } : { type: "image/jpeg", quality: quality === "best" ? 0.92 : 0.78 })
    return { bytes: new Uint8Array(await blob.arrayBuffer()), kind: asPng ? ("png" as const) : ("jpg" as const), width, height }
  } finally {
    picture.close()
  }
}

export async function imagesToPdf(files: File[], settings: PageSettings, signal: AbortSignal, onProgress: (fraction: number) => void) {
  const { PDFDocument, concatTransformationMatrix, drawObject, popGraphicsState, pushGraphicsState } = await import("pdf-lib")
  const pdf = await PDFDocument.create()
  pdf.setProducer("Toolbox")
  pdf.setCreator("Toolbox")
  const skipped: string[] = []
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted()
    try {
      const ready = await prepare(file, settings.quality)
      const { page: size, picture: place } = layOut(ready, settings)
      const plain = ready.kind === "png" ? pngFacts(ready.bytes) : null
      if (plain) {
        const colours = plain.grey ? 1 : 3
        const stream = pdf.context.stream(plain.data, {
          Type: "XObject",
          Subtype: "Image",
          Width: plain.width,
          Height: plain.height,
          ColorSpace: plain.grey ? "DeviceGray" : "DeviceRGB",
          BitsPerComponent: 8,
          Filter: "FlateDecode",
          DecodeParms: { Predictor: 15, Colors: colours, BitsPerComponent: 8, Columns: plain.width },
        })
        const page = pdf.addPage([size.width, size.height])
        const name = page.node.newXObject("Image", pdf.context.register(stream))
        page.pushOperators(pushGraphicsState(), concatTransformationMatrix(place.width, 0, 0, place.height, place.x, place.y), drawObject(name), popGraphicsState())
      } else {
        const image = ready.kind === "jpg" ? await pdf.embedJpg(ready.bytes) : await pdf.embedPng(ready.bytes)
        pdf.addPage([size.width, size.height]).drawImage(image, place)
        // written now, so the memory of one picture is free before the next is opened
        await image.embed()
      }
    } catch {
      signal.throwIfAborted()
      skipped.push(file.name)
    }
    onProgress(((i + 1) / files.length) * 0.95)
  }
  if (pdf.getPageCount() === 0) {
    throw new ImageError(files.length === 1 ? `"${files[0].name}" couldn't be opened. It may be damaged, or not really a picture.` : "None of these pictures could be opened. They may be damaged, or not really pictures.")
  }
  return { bytes: await pdf.save(), pages: pdf.getPageCount(), skipped }
}
