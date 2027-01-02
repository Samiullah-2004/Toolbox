// Main-thread side of Convert Image: sizes a picture, sends its pixels to a worker of its own, and gives
// back the file. Used for the live preview and for the real conversion, so they are always the same.

import { outputSize, pictureFormats, traceSize, type OutputSize, type PictureFormat, type TraceSettings } from "@/lib/image/formats"
import { ImageError } from "@/lib/image/image"
import type { OpenedPicture } from "@/lib/image/open"
import { OFFLINE_MESSAGE } from "@/lib/errors"

export interface ConvertSettings {
  format: PictureFormat
  /** 1 to 100, for JPG, WebP and AVIF */
  quality: number
  size: OutputSize
  /** a colour behind see-through parts, or null to keep them (JPG and BMP always need one: white) */
  background: string | null
  trace: TraceSettings
  iconSizes: number[]
}

export type ConvertRequest = Omit<ConvertSettings, "size"> & { bitmap: ImageBitmap; size: { width: number; height: number } }
export type ConvertResponse = { ok: true; bytes: Uint8Array; shapes?: number } | { ok: false; message: string }

export interface Converted {
  bytes: Uint8Array
  type: string
  width: number
  height: number
  /** how many shapes an SVG is made of */
  shapes?: number
}

/** Saving WebP is up to the browser (Safari can't yet); everything else we can always write */
export function canSave(format: PictureFormat) {
  if (format !== "webp") return true
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 1
  return canvas.toDataURL("image/webp").startsWith("data:image/webp")
}

function problem(message: string, format: PictureFormat) {
  if (message === "unsupported") return `This browser can't save ${pictureFormats[format].title} files. Choose PNG or JPG.`
  if (/fetch/i.test(message)) return OFFLINE_MESSAGE
  if (/memory|allocation|unreachable/i.test(message)) return "This picture is too big for your device's memory. Choose a smaller size."
  return "This picture couldn't be converted. Try another format or a smaller size."
}

export async function convertPicture(picture: OpenedPicture, settings: ConvertSettings, signal: AbortSignal): Promise<Converted> {
  const { format } = settings
  const size = outputSize(picture.width, picture.height, settings.size)
  const largestIcon = Math.max(...settings.iconSizes)
  const fit = Math.min(1, largestIcon / Math.max(picture.width, picture.height))
  // the pixels each format starts from: SVG shapes and icons don't need all of a big photo
  const drawn =
    format === "svg"
      ? traceSize(picture.width, picture.height, settings.trace.style)
      : format === "ico"
        ? picture.drawing
          ? outputSize(picture.width, picture.height, { kind: "percent", value: (largestIcon / Math.max(picture.width, picture.height)) * 100 })
          : { width: Math.max(1, Math.round(picture.width * fit)), height: Math.max(1, Math.round(picture.height * fit)) }
        : size
  const bitmap = await picture.pixels(drawn.width, drawn.height)
  if (signal.aborted) {
    bitmap.close()
    signal.throwIfAborted()
  }

  const worker = new Worker(new URL("../../workers/convert.worker.ts", import.meta.url), { type: "module" })
  return new Promise((resolve, reject) => {
    const finish = () => {
      signal.removeEventListener("abort", onAbort)
      worker.terminate()
    }
    const onAbort = () => {
      finish()
      reject(new DOMException("Cancelled", "AbortError"))
    }
    worker.onmessage = ({ data }: MessageEvent<ConvertResponse>) => {
      finish()
      if (!data.ok) return reject(new ImageError(problem(data.message, format)))
      const shown = format === "ico" ? { width: largestIcon, height: largestIcon } : size
      resolve({ bytes: data.bytes, type: pictureFormats[format].type, ...shown, shapes: data.shapes })
    }
    worker.onerror = () => {
      finish()
      reject(new ImageError("The image engine couldn't start. Please reload the page and try again."))
    }
    signal.addEventListener("abort", onAbort, { once: true })
    worker.postMessage({ ...settings, size, bitmap } satisfies ConvertRequest, [bitmap])
  })
}
