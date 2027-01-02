// PDF to Images: draws pages with pdf.js at the sharpness the person chose.

import { ImageError, extensionFor, type ImageType } from "@/lib/image/image"
import { openPdf } from "@/lib/pdf/pdfjs"

/** The most pixels one page may have; phones refuse to draw more */
const MAX_PIXELS = 40_000_000

/** Width and height of a page (in points, 72 to an inch) at this many dots per inch */
export function pagePixels(page: { width: number; height: number }, dpi: number) {
  const wanted = dpi / 72
  const scale = Math.min(wanted, Math.sqrt(MAX_PIXELS / (page.width * page.height)))
  return { width: Math.max(1, Math.round(page.width * scale)), height: Math.max(1, Math.round(page.height * scale)), scale }
}

export async function pdfToImages(
  file: File,
  pages: number[],
  { type, dpi }: { type: ImageType; dpi: number },
  signal: AbortSignal,
  onProgress: (fraction: number) => void
) {
  const pdf = await openPdf(file)
  const base = file.name.replace(/\.pdf$/i, "")
  const digits = String(Math.max(...pages)).length
  const images: { bytes: Uint8Array; name: string; width: number; height: number }[] = []
  const canvas = document.createElement("canvas")
  for (const [i, number] of pages.entries()) {
    signal.throwIfAborted()
    const page = await pdf.getPage(number)
    const { width, height, scale } = pagePixels(page.getViewport({ scale: 1 }), dpi)
    canvas.width = width
    canvas.height = height
    const task = page.render({ canvas, viewport: page.getViewport({ scale }), background: "#ffffff" })
    const stop = () => task.cancel()
    signal.addEventListener("abort", stop, { once: true })
    try {
      await task.promise
    } catch (error) {
      signal.throwIfAborted()
      throw error
    } finally {
      signal.removeEventListener("abort", stop)
    }
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92))
    if (!blob) throw new ImageError("This page is too big for your device's memory. Choose a lower sharpness.")
    const extension = extensionFor[blob.type as ImageType] ?? "png"
    images.push({
      bytes: new Uint8Array(await blob.arrayBuffer()),
      // page 03 comes before page 10 in every folder
      name: `${base} - page ${String(number).padStart(digits, "0")}.${extension}`,
      width,
      height,
    })
    page.cleanup()
    onProgress((i + 1) / pages.length)
  }
  canvas.width = canvas.height = 0
  return images
}
