// Opens any picture Convert Image takes: what the browser reads by itself, iPhone HEIC photos, and SVG
// drawings, which have no pixels until we choose how many.

import { svgSize } from "@/lib/image/formats"
import { ImageError } from "@/lib/image/image"

export interface OpenedPicture {
  width: number
  height: number
  /** a drawing (SVG): sharp at any size */
  drawing: boolean
  /** more than one picture inside (an animated GIF): only the first is used */
  animated: boolean
  /** some parts are see-through */
  seeThrough: boolean
  /** roughly how many colours it has: a drawing has few, a photo has many */
  colours: number
  /** The pixels at this size. The caller closes the bitmap. */
  pixels: (width: number, height: number) => Promise<ImageBitmap>
  close: () => void
}

const unreadable = (name: string) => new ImageError(`"${name}" couldn't be opened. It may be damaged, or not really a picture.`)

const extensionOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? ""

async function firstBytes(file: File) {
  return new Uint8Array(await file.slice(0, 64).arrayBuffer())
}

/** What the file really is, from its first bytes: phones and chats often save a picture under the wrong ending */
async function realKind(file: File): Promise<"svg" | "heic" | "gif" | "other"> {
  const head = await firstBytes(file)
  const text = String.fromCharCode(...head)
  if (text.startsWith("GIF8")) return "gif"
  if (text.slice(4, 8) === "ftyp" && /hei[cxms]|hev[cxms]|mif1|msf1/.test(text.slice(8, 32)) && !text.slice(8, 32).includes("avif")) return "heic"
  if (file.type === "image/svg+xml" || extensionOf(file.name) === "svg") return "svg"
  return "other"
}

/** A GIF with more than one frame: each frame starts with the same three bytes */
async function hasManyFrames(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let frames = 0
  for (let i = 0; i < bytes.length - 3 && frames < 2; i++) if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9 && bytes[i + 2] === 0x04) frames++
  return frames > 1
}

/** Looks at a small copy: does it have see-through parts, and is it a drawing or a photo? */
async function sample(source: ImageBitmap) {
  const side = 64
  const canvas = new OffscreenCanvas(side, side)
  const context = canvas.getContext("2d", { willReadFrequently: true })!
  context.drawImage(source, 0, 0, side, side)
  const { data } = context.getImageData(0, 0, side, side)
  const colours = new Set<number>()
  let seeThrough = false
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 250) seeThrough = true
    if (data[i + 3] > 30) colours.add(((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4))
  }
  return { seeThrough, colours: colours.size }
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error("unreadable"))
    image.src = url
  })
}

async function openSvg(file: File): Promise<OpenedPicture> {
  const root = new DOMParser().parseFromString(await file.text(), "image/svg+xml").documentElement
  if (root.nodeName.toLowerCase() !== "svg") throw unreadable(file.name)
  const size = svgSize({ width: root.getAttribute("width"), height: root.getAttribute("height"), viewBox: root.getAttribute("viewBox") })
  // without a viewBox a larger size would only add empty space around the drawing
  if (!root.getAttribute("viewBox")) root.setAttribute("viewBox", `0 0 ${size.width} ${size.height}`)
  const picture = {
    ...size,
    drawing: true,
    animated: false,
    seeThrough: true,
    colours: 0,
    async pixels(width: number, height: number) {
      root.setAttribute("width", String(width))
      root.setAttribute("height", String(height))
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" }))
      try {
        // the browser draws SVG files as pictures: no scripts run and nothing is loaded from elsewhere
        const image = await loadImage(url).catch(() => Promise.reject(unreadable(file.name)))
        const canvas = new OffscreenCanvas(width, height)
        canvas.getContext("2d")!.drawImage(image, 0, 0, width, height)
        return canvas.transferToImageBitmap()
      } finally {
        URL.revokeObjectURL(url)
      }
    },
    close: () => {},
  }
  const small = await picture.pixels(64, 64)
  Object.assign(picture, await sample(small))
  small.close()
  return picture
}

async function readPixels(file: File, kind: "heic" | "gif" | "other"): Promise<ImageBitmap> {
  if (kind === "heic") {
    const { heicTo } = await import("heic-to/next")
    return heicTo({ blob: file, type: "bitmap" })
  }
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" })
  } catch {
    // some browsers open fewer formats this way than in a page (icons, for example)
    const url = URL.createObjectURL(file)
    try {
      const image = await loadImage(url)
      return await createImageBitmap(image)
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

export async function openPicture(file: File): Promise<OpenedPicture> {
  const kind = await realKind(file)
  if (kind === "svg") return openSvg(file)
  let bitmap: ImageBitmap
  try {
    bitmap = await readPixels(file, kind)
  } catch {
    throw unreadable(file.name)
  }
  return {
    width: bitmap.width,
    height: bitmap.height,
    drawing: false,
    ...(await sample(bitmap)),
    animated: kind === "gif" && (await hasManyFrames(file)),
    pixels: (width, height) =>
      width === bitmap.width && height === bitmap.height
        ? createImageBitmap(bitmap)
        : createImageBitmap(bitmap, { resizeWidth: width, resizeHeight: height, resizeQuality: "high" }),
    close: () => bitmap.close(),
  }
}
