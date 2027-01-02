// Reads the facts the hero shows about a file the person drops or picks (§6.8). Everything comes
// from the file itself, on this device: its name and size, its type, the pixel size of a picture,
// the length of a recording and one frame of a video. Nothing is uploaded and pdf.js is never
// loaded here, so a PDF shows no page count. No three.js import: the CSS stack uses this too.

import { formatBytes } from "@/lib/format"
import { detectKind, fileTypeLabel, type FileKind } from "@/lib/tools"
import type { SlabShape } from "@/components/stack/specs"
import { SHAPE_SIZE } from "@/components/stack/pose"

export type Thumbnail = ImageBitmap | HTMLCanvasElement

export interface FileFacts {
  file: File
  name: string
  size: number
  sizeLabel: string
  /** "PDF", "JPG", "MOV" (from the extension) */
  typeLabel: string
  kind: FileKind | null
  width?: number
  height?: number
  durationSec?: number
  /** A picture of the file for its slab face: the photo, or a frame at 10% of a video */
  thumbnail: Thumbnail | null
  /** The slab the file becomes */
  shape: SlabShape
  /** Face size in scene units (shape size, or a photo's own aspect clamped to 0.6–1.8) */
  faceW: number
  faceH: number
  /** "photo.jpg · 2.4 MB · JPG · 4032 × 3024" */
  line: string
}

const THUMB_WIDTH = 768
const VIDEO_TIMEOUT = 3000

/** "48:12" or "1:02:05" */
export function formatDuration(seconds: number) {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, "0")
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      () => {
        clearTimeout(timer)
        resolve(null)
      }
    )
  })
}

function once(target: EventTarget, ok: string, fail = "error") {
  return new Promise<void>((resolve, reject) => {
    const done = () => {
      target.removeEventListener(ok, done)
      target.removeEventListener(fail, bad)
      resolve()
    }
    const bad = () => {
      target.removeEventListener(ok, done)
      target.removeEventListener(fail, bad)
      reject(new Error(fail))
    }
    target.addEventListener(ok, done)
    target.addEventListener(fail, bad)
  })
}

/** A scaled copy drawn on a canvas, for browsers whose createImageBitmap can't resize */
function drawScaled(source: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const width = Math.min(THUMB_WIDTH, w)
  const height = Math.max(1, Math.round((h / w) * width))
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(source, 0, 0, width, height)
  }
  return canvas
}

async function readImage(file: File) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await once(img, "load")
    const width = img.naturalWidth
    const height = img.naturalHeight
    let thumbnail: Thumbnail | null = null
    try {
      thumbnail = await createImageBitmap(file, { resizeWidth: Math.min(THUMB_WIDTH, width || THUMB_WIDTH), resizeQuality: "high" })
    } catch {
      thumbnail = width && height ? drawScaled(img, width, height) : null
    }
    return { width, height, thumbnail }
  } catch {
    return { width: undefined, height: undefined, thumbnail: null }
  } finally {
    URL.revokeObjectURL(url)
  }
}

interface MediaFacts {
  durationSec?: number
  width?: number
  height?: number
  thumbnail?: Thumbnail | null
}

async function readMedia(file: File, video: boolean): Promise<MediaFacts> {
  const url = URL.createObjectURL(file)
  const el = document.createElement(video ? "video" : "audio")
  el.preload = "metadata"
  el.muted = true
  if (el instanceof HTMLVideoElement) el.playsInline = true
  try {
    el.src = url
    const meta = await withTimeout(once(el, "loadedmetadata"), VIDEO_TIMEOUT)
    if (meta === null) return {}
    const durationSec = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : undefined
    if (!(el instanceof HTMLVideoElement)) return { durationSec }
    const width = el.videoWidth || undefined
    const height = el.videoHeight || undefined
    let thumbnail: Thumbnail | null = null
    if (width && height) {
      el.currentTime = durationSec ? durationSec * 0.1 : 0
      const seeked = await withTimeout(once(el, "seeked"), VIDEO_TIMEOUT)
      if (seeked !== null) {
        try {
          thumbnail = await createImageBitmap(el, { resizeWidth: Math.min(THUMB_WIDTH, width), resizeQuality: "high" })
        } catch {
          thumbnail = drawScaled(el, width, height)
        }
      }
    }
    return { durationSec, width, height, thumbnail }
  } catch {
    return {}
  } finally {
    el.removeAttribute("src")
    el.load()
    URL.revokeObjectURL(url)
  }
}

function shapeFor(kind: FileKind | null, width?: number, height?: number) {
  if (kind === "image" || kind === "heic" || kind === "picture") {
    if (!width || !height) return { shape: "photo" as const, ...SHAPE_SIZE.photo }
    const aspect = Math.min(1.8, Math.max(0.6, width / height))
    // Landscape keeps the photo width; portrait keeps the page height, so every file reads as a print
    return aspect >= 1
      ? { shape: "photo" as const, w: 3.6, h: 3.6 / aspect }
      : { shape: "photo" as const, w: 4.243 * aspect, h: 4.243 }
  }
  if (kind === "video") return { shape: "frame" as const, ...SHAPE_SIZE.frame }
  if (kind === "audio") return { shape: "strip" as const, ...SHAPE_SIZE.strip }
  return { shape: "page" as const, ...SHAPE_SIZE.page }
}

export async function readFileFacts(file: File): Promise<FileFacts> {
  const kind = detectKind(file)
  const typeLabel = fileTypeLabel(file)
  let width: number | undefined
  let height: number | undefined
  let durationSec: number | undefined
  let thumbnail: Thumbnail | null = null

  if (kind === "image" || kind === "picture") ({ width, height, thumbnail } = await readImage(file))
  else if (kind === "video") {
    const media = await readMedia(file, true)
    ;({ width, height, durationSec } = media)
    thumbnail = media.thumbnail ?? null
  }
  else if (kind === "audio") ({ durationSec } = await readMedia(file, false))

  const { shape, w, h } = shapeFor(kind, width, height)
  const sizeLabel = formatBytes(file.size)
  const parts = [file.name, sizeLabel, typeLabel]
  if (width && height) parts.push(`${width} × ${height}`)
  if (durationSec) parts.push(formatDuration(durationSec))

  return { file, name: file.name, size: file.size, sizeLabel, typeLabel, kind, width, height, durationSec, thumbnail, shape, faceW: w, faceH: h, line: parts.join(" · ") }
}

/** Frees the decoded picture (call when the file is replaced or the hero unmounts) */
export function releaseFacts(facts: FileFacts | null) {
  if (facts?.thumbnail && "close" in facts.thumbnail) facts.thumbnail.close()
}

/** An object URL of the thumbnail for the CSS stack. The caller revokes it. */
export async function thumbnailUrl(thumbnail: Thumbnail): Promise<string | null> {
  const canvas = thumbnail instanceof HTMLCanvasElement ? thumbnail : drawScaled(thumbnail, thumbnail.width, thumbnail.height)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86))
  return blob ? URL.createObjectURL(blob) : null
}
