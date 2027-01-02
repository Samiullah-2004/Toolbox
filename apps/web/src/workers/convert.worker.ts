// The Convert Image worker: pixels in, a file in the chosen format out. One job per worker, so Cancel
// (or a newer preview) simply closes it. See lib/image/convert.ts.

import { clearPlainBackground, finishSvg, traceOptions, writeBmp, writeIco, type TraceSettings } from "@/lib/image/formats"
import type { ConvertRequest, ConvertResponse } from "@/lib/image/convert"
import { tracePixels } from "@/lib/image/vtracer"
import type { AVIFModule } from "@jsquash/avif/codec/enc/avif_enc.js"

const post = (message: ConvertResponse, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(message, transfer)

/** The picture on a canvas, over a colour when one is given */
function paint(bitmap: ImageBitmap, background: string | null, width = bitmap.width, height = bitmap.height) {
  const canvas = new OffscreenCanvas(width, height)
  const context = canvas.getContext("2d", { willReadFrequently: true })!
  context.imageSmoothingQuality = "high"
  if (background) {
    context.fillStyle = background
    context.fillRect(0, 0, width, height)
  }
  // kept whole and centred when the shapes differ (a wide logo in a square icon)
  const scale = Math.min(width / bitmap.width, height / bitmap.height)
  const [w, h] = [bitmap.width * scale, bitmap.height * scale]
  context.drawImage(bitmap, (width - w) / 2, (height - h) / 2, w, h)
  return { canvas, pixels: () => context.getImageData(0, 0, width, height) }
}

async function encode(canvas: OffscreenCanvas, type: string, quality?: number) {
  const blob = await canvas.convertToBlob({ type, quality })
  // a browser that can't write a format quietly gives a PNG instead
  if (blob.type !== type) throw new Error("unsupported")
  return new Uint8Array(await blob.arrayBuffer())
}

let avif: Promise<AVIFModule> | null = null

async function encodeAvif(image: ImageData, quality: number) {
  avif ??= import("@jsquash/avif/codec/enc/avif_enc_simd.js").then(({ default: start }) => start({ noInitialRun: true, locateFile: () => "/codecs/avif.wasm" }))
  const encoder = (await avif)!
  const options = {
    // AVIF reaches the look of a JPG with a lower number
    quality: Math.round(quality * 0.72),
    qualityAlpha: -1,
    denoiseLevel: 0,
    tileColsLog2: 0,
    tileRowsLog2: 0,
    // slower finds smaller files; a big photo would keep people waiting for a few KB
    speed: image.width * image.height > 3_000_000 ? 9 : 7,
    subsample: quality >= 90 ? 3 : 1,
    chromaDeltaQ: false,
    sharpness: 0,
    tune: 0,
    enableSharpYUV: false,
    bitDepth: 8,
    // the encoder wants this one too, though its types don't say so
    lossless: false,
  }
  const bytes = encoder.encode(image.data, image.width, image.height, options)
  if (!bytes) throw new Error("The AVIF encoder gave nothing")
  return bytes.slice()
}

async function trace(bitmap: ImageBitmap, background: string | null, settings: TraceSettings, size: { width: number; height: number }) {
  // black and white looks at how dark a spot is, and see-through spots must count as white
  const { pixels } = paint(bitmap, settings.style === "ink" ? (background ?? "#ffffff") : background)
  const image = pixels()
  if (settings.clearBackground && settings.style !== "ink") clearPlainBackground(image.data, image.width, image.height)
  const svg = finishSvg(await tracePixels(image.data, image.width, image.height, traceOptions(settings)), size)
  return { bytes: new TextEncoder().encode(svg), shapes: (svg.match(/<path/g) ?? []).length }
}

self.onmessage = async (event: MessageEvent<ConvertRequest>) => {
  const { bitmap, format, quality, background, trace: settings, iconSizes, size } = event.data
  try {
    let bytes: Uint8Array
    let shapes: number | undefined
    switch (format) {
      case "svg":
        ;({ bytes, shapes } = await trace(bitmap, background, settings, size))
        break
      case "ico":
        bytes = writeIco(
          await Promise.all(iconSizes.map(async (side) => ({ size: side, png: await encode(paint(bitmap, background, side, side).canvas, "image/png") })))
        )
        break
      case "bmp":
        bytes = writeBmp(paint(bitmap, background ?? "#ffffff").pixels().data, bitmap.width, bitmap.height)
        break
      case "avif":
        bytes = await encodeAvif(paint(bitmap, background).pixels(), quality)
        break
      case "jpg":
        bytes = await encode(paint(bitmap, background ?? "#ffffff").canvas, "image/jpeg", quality / 100)
        break
      case "webp":
        bytes = await encode(paint(bitmap, background).canvas, "image/webp", quality / 100)
        break
      case "png":
        bytes = await encode(paint(bitmap, background).canvas, "image/png")
    }
    bitmap.close()
    post({ ok: true, bytes, shapes }, [bytes.buffer])
  } catch (error) {
    post({ ok: false, message: error instanceof Error ? error.message : String(error) })
  }
}
