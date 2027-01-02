import { deflateSync } from "node:zlib"
import { describe, expect, it } from "vitest"
import { jpegFacts, layOut, pngFacts, withoutDetails } from "@/lib/pdf/from-images"
import { marksFor, type NumberSettings, type StampSettings, type WordsSettings } from "@/lib/pdf/stamp"
import { pagePixels } from "@/lib/pdf/to-images"

describe("layOut", () => {
  const a4 = { size: "a4", direction: "auto", margin: "small" } as const
  it("turns the page to suit the picture and keeps its shape, in the middle", () => {
    const wide = layOut({ width: 4000, height: 3000 }, a4)
    expect(wide.page.width).toBeGreaterThan(wide.page.height)
    expect(wide.picture.width / wide.picture.height).toBeCloseTo(4 / 3)
    expect(wide.picture.x * 2 + wide.picture.width).toBeCloseTo(wide.page.width)
    expect(wide.picture.y).toBeGreaterThanOrEqual(28 - 1e-6)
    expect(layOut({ width: 3000, height: 4000 }, a4).page.width).toBeCloseTo(595.28)
  })
  it("keeps the direction the person chose", () => {
    expect(layOut({ width: 4000, height: 3000 }, { ...a4, direction: "portrait" }).page.height).toBeCloseTo(841.89)
  })
  it("makes the page the shape of the picture", () => {
    const { page, picture } = layOut({ width: 1000, height: 250 }, { size: "picture", direction: "auto", margin: "none" })
    expect(page.width / page.height).toBeCloseTo(4)
    expect(picture).toMatchObject({ x: 0, y: 0 })
    expect(picture.width).toBeCloseTo(page.width)
  })
})

/** A JPG's opening: an optional EXIF turn, then the frame with its number of colours */
function jpeg(turn: number | null, colours = 3) {
  const exif = [0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, turn ?? 1, 0, 0, 0, 0, 0, 0]
  const app1 = turn === null ? [] : [0xff, 0xe1, 0, exif.length + 2, ...exif]
  return new Uint8Array([0xff, 0xd8, ...app1, 0xff, 0xc0, 0, 17, 8, 0, 10, 0, 10, colours, ...new Array(9).fill(0), 0xff, 0xd9])
}

describe("jpegFacts", () => {
  it("reads the turn and the colours", () => {
    expect(jpegFacts(jpeg(null))).toEqual({ turned: false, colours: 3 })
    expect(jpegFacts(jpeg(1))).toEqual({ turned: false, colours: 3 })
    expect(jpegFacts(jpeg(6))).toEqual({ turned: true, colours: 3 })
    expect(jpegFacts(jpeg(null, 4))).toEqual({ turned: false, colours: 4 })
  })
  it("knows when a file isn't a JPG", () => {
    expect(jpegFacts(new Uint8Array([0x89, 0x50, 0, 0]))).toBeNull()
    expect(jpegFacts(new Uint8Array([0xff, 0xd8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull()
  })
})

describe("withoutDetails", () => {
  it("takes out where the photo was taken and nothing else", () => {
    expect(withoutDetails(jpeg(1))).toEqual(jpeg(null))
    expect(withoutDetails(jpeg(null))).toEqual(jpeg(null))
  })
})

function png(colour: number, extra: [string, Uint8Array][] = []) {
  const chunk = (name: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length)
    new DataView(out.buffer).setUint32(0, data.length)
    out.set([...name].map((letter) => letter.charCodeAt(0)), 4)
    out.set(data, 8)
    return out
  }
  const head = new Uint8Array([0, 0, 0, 2, 0, 0, 0, 1, 8, colour, 0, 0, 0])
  const data = new Uint8Array(deflateSync(new Uint8Array(7)))
  const parts = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk("IHDR", head), ...extra.map(([name, bytes]) => chunk(name, bytes)), chunk("IDAT", data.subarray(0, 4)), chunk("IDAT", data.subarray(4)), chunk("IEND", new Uint8Array())]
  return { file: new Uint8Array(parts.flatMap((part) => [...part])), data }
}

describe("pngFacts", () => {
  it("joins the picture data of a plain PNG", () => {
    const { file, data } = png(2)
    expect(pngFacts(file)).toEqual({ width: 2, height: 1, grey: false, data })
    expect(pngFacts(png(0).file)?.grey).toBe(true)
  })
  it("leaves see-through and colour-table pictures to be redrawn", () => {
    expect(pngFacts(png(6).file)).toBeNull()
    expect(pngFacts(png(3).file)).toBeNull()
    expect(pngFacts(png(2, [["tRNS", new Uint8Array(6)]]).file)).toBeNull()
  })
})

describe("pagePixels", () => {
  it("turns points into pixels, and never makes more than a phone can draw", () => {
    expect(pagePixels({ width: 595, height: 842 }, 144)).toMatchObject({ width: 1190, height: 1684 })
    const poster = pagePixels({ width: 5000, height: 7000 }, 300)
    expect(poster.width * poster.height).toBeLessThanOrEqual(40_100_000)
  })
})

describe("marksFor", () => {
  const page = { width: 600, height: 800 }
  const measure = (text: string) => text.length * 0.5
  const words: WordsSettings = { text: "DRAFT", place: "across", size: null, colour: "#000000", strength: 0.2, angle: 45 }
  const numbers: NumberSettings = { spot: "bottom", style: "page-of", start: 1, skipCover: false, size: 10, colour: "#000000" }
  const on = (number: number, settings: Partial<StampSettings>) => marksFor(number, page, { words: null, numbers: null, pages: [1, 2, 3], ...settings }, measure)

  it("puts words across the middle, as big as fits", () => {
    const [mark] = on(1, { words })
    expect(mark).toMatchObject({ x: 300, y: 400, angle: 45 })
    const reach = (measure("DRAFT") * mark.size * Math.SQRT1_2) / 2
    expect(reach).toBeLessThan(300)
    expect(reach).toBeGreaterThan(80)
  })
  it("keeps long words in a corner on the page", () => {
    const [mark] = on(1, { words: { ...words, text: "x".repeat(200), place: "top-left" } })
    expect(mark.x - (measure(mark.text) * mark.size) / 2).toBeCloseTo(28)
    expect(mark.angle).toBe(0)
  })
  it("covers the page with tiles, and never with thousands", () => {
    const tiles = on(1, { words: { ...words, place: "tile" } })
    expect(tiles.length).toBeGreaterThan(8)
    for (const [left, top] of [[0, 0], [300, 0], [0, 400], [300, 400]]) expect(tiles.some(({ x, y }) => x >= left && x <= left + 300 && y >= top && y <= top + 400)).toBe(true)
    expect(on(1, { words: { ...words, text: "a", size: 6, place: "tile" } }).length).toBeLessThan(800)
  })
  it("numbers the pages, with or without the cover", () => {
    const text = (settings: NumberSettings, pages = [1, 2, 3]) => [1, 2, 3].map((n) => on(n, { numbers: settings, pages })[0]?.text)
    expect(text(numbers)).toEqual(["Page 1 of 3", "Page 2 of 3", "Page 3 of 3"])
    expect(text({ ...numbers, skipCover: true })).toEqual([undefined, "Page 1 of 2", "Page 2 of 2"])
    expect(text({ ...numbers, style: "plain", start: 5 }, [2, 3])).toEqual([undefined, "5", "6"])
  })
  it("doesn't write words on top of a number in the same place", () => {
    const [name, number] = on(1, { words: { ...words, place: "bottom" }, numbers })
    expect(number.y - name.y).toBeGreaterThanOrEqual(number.size)
  })
  it("leaves other pages and empty words alone", () => {
    expect(on(2, { words, pages: [1] })).toEqual([])
    expect(on(1, { words: { ...words, text: "  " } })).toEqual([])
  })
})
