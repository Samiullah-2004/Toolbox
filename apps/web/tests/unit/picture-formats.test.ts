import { describe, expect, it } from "vitest"
import { clearPlainBackground, defaultTrace, finishSvg, outputSize, svgSize, traceOptions, traceSize, writeBmp, writeIco } from "@/lib/image/formats"

describe("how large a converted picture is", () => {
  it("follows a percentage or a width, and keeps the shape", () => {
    expect(outputSize(4000, 3000, { kind: "percent", value: 25 })).toEqual({ width: 1000, height: 750 })
    expect(outputSize(4000, 3000, { kind: "width", value: 800 })).toEqual({ width: 800, height: 600 })
    expect(outputSize(10, 1, { kind: "percent", value: 1 })).toEqual({ width: 1, height: 1 })
  })
  it("says so when the result would be too big for a browser", () => {
    expect(() => outputSize(8000, 6000, { kind: "percent", value: 200 })).toThrow(/too big/)
  })
  it("traces big photos smaller, and small logos bigger", () => {
    expect(traceSize(4000, 3000, "photo")).toEqual({ width: 900, height: 675 })
    expect(traceSize(200, 100, "logo")).toEqual({ width: 400, height: 200 })
    expect(traceSize(1000, 500, "logo")).toEqual({ width: 1000, height: 500 })
  })
})

describe("the size of an SVG drawing", () => {
  it.each([
    [{ width: "120", height: "80px" }, 120, 80],
    [{ width: "1in", height: "25.4mm" }, 96, 96],
    [{ viewBox: "0 0 24 12" }, 24, 12],
    [{ width: "100%", height: "100%", viewBox: "0,0,640,480" }, 640, 480],
    [{ width: "48", viewBox: "0 0 24 12" }, 48, 24],
    [{}, 300, 150],
  ])("%j", (attributes, width, height) => expect(svgSize(attributes)).toEqual({ width, height }))
})

/** a 7 × 7 white picture with a red ring, whose middle is white too */
function ring() {
  const pixels = new Uint8ClampedArray(7 * 7 * 4).fill(255)
  for (let y = 1; y <= 5; y++)
    for (let x = 1; x <= 5; x++)
      if (x === 1 || x === 5 || y === 1 || y === 5) pixels.set([200, 0, 0, 255], (y * 7 + x) * 4)
  return pixels
}

describe("making a plain background see-through", () => {
  it("clears what touches the edge and keeps what is inside the drawing", () => {
    const pixels = ring()
    expect(clearPlainBackground(pixels, 7, 7)).toBe(true)
    const alpha = (x: number, y: number) => pixels[(y * 7 + x) * 4 + 3]
    expect(alpha(0, 3)).toBe(0)
    expect(alpha(1, 1)).toBe(255)
    expect(alpha(3, 3)).toBe(255)
  })
  it("leaves a photo alone, where the corners differ", () => {
    const pixels = ring()
    pixels.set([0, 0, 0, 255], 0)
    pixels.set([0, 90, 200, 255], 6 * 4)
    const before = pixels.slice()
    expect(clearPlainBackground(pixels, 7, 7)).toBe(false)
    expect(pixels).toEqual(before)
  })
})

describe("the SVG file", () => {
  it("is shown at the picture's size and can grow", () => {
    const svg = finishSvg('<?xml version="1.0"?>\n<!-- Generator -->\n<svg version="1.1" xmlns="x" width="900" height="600">\n<path d="M0,0Z"/>\n</svg>', { width: 3000, height: 2000 })
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="3000" height="2000" viewBox="0 0 900 600"><path/)
    expect(svg.trim().endsWith("</svg>")).toBe(true)
  })
  it("turns the plain choices into the tracer's numbers", () => {
    expect(traceOptions({ ...defaultTrace, detail: 99 }).filterSpeckle).toBe(2)
    expect(traceOptions({ ...defaultTrace, style: "ink", darkness: 50 })).toMatchObject({ clustering: "bw", binaryThreshold: 128 })
    expect(traceOptions({ ...defaultTrace, corners: "sharp" }).mode).toBe("polygon")
  })
})

describe("files written by hand", () => {
  it("writes an icon with each size where its entry says", () => {
    const icon = writeIco([
      { size: 16, png: new Uint8Array([1, 2, 3]) },
      { size: 256, png: new Uint8Array([4, 5]) },
    ])
    const view = new DataView(icon.buffer)
    expect([view.getUint16(0, true), view.getUint16(2, true), view.getUint16(4, true)]).toEqual([0, 1, 2])
    expect(icon[6]).toBe(16)
    expect(icon[22]).toBe(0) // 256
    expect([...icon.slice(view.getUint32(34, true))]).toEqual([4, 5])
  })
  it("writes a BMP from the bottom up, blue first", () => {
    // red over blue, one pixel wide
    const bmp = writeBmp(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]), 1, 2)
    expect(bmp).toHaveLength(54 + 8)
    expect([...bmp.slice(54)]).toEqual([255, 0, 0, 0, 0, 0, 255, 0])
  })
})
