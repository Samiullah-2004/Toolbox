import { describe, expect, it } from "vitest"
import { receiveHandoffs, handOffFiles } from "@/lib/file-handoff"
import { chainReady, chains } from "@/lib/jugaad"
import {
  acceptLabel,
  acceptsFile,
  categories,
  detectKind,
  getTool,
  maxFileSizeMB,
  scoreMatch,
  searchTools,
  suggestToolsForFile,
  tools,
} from "@/lib/tools"

const file = (name: string, type = "") => new File(["x"], name, { type })

describe("the tool list is consistent", () => {
  it("has 40 tools with unique slugs, all working", () => {
    expect(tools).toHaveLength(40)
    expect(new Set(tools.map((t) => t.slug)).size).toBe(tools.length)
    expect(tools.every((t) => t.live)).toBe(true)
  })

  it("puts every tool in a real category, with the words a page needs", () => {
    const ids = new Set(categories.map((c) => c.id))
    for (const tool of tools) {
      expect(ids.has(tool.category), tool.slug).toBe(true)
      expect(tool.name.trim(), tool.slug).not.toBe("")
      expect(tool.description.trim(), tool.slug).not.toBe("")
      expect(tool.actionLabel.trim(), tool.slug).not.toBe("")
      expect(tool.step.trim(), tool.slug).not.toBe("")
      expect(tool.slug, tool.slug).toMatch(/^[a-z0-9-]+$/)
    }
  })

  it("says which files each file tool takes", () => {
    for (const tool of tools.filter((t) => t.input === "files")) expect(tool.kinds?.length, tool.slug).toBeGreaterThan(0)
  })

  it("links every Jugaad chain to tools that exist and work", () => {
    for (const chain of chains) {
      for (const slug of chain.steps) expect(getTool(slug), `${chain.id}: ${slug}`).toBeDefined()
      expect(chainReady(chain)).toBe(true)
    }
  })

  it("limits the Document Scanner to the 20 photos the server takes", () => {
    expect(getTool("document-scanner")?.maxFiles).toBe(20)
  })
})

describe("recognising files", () => {
  it.each([
    ["form.pdf", "", "pdf"],
    ["IMG_0001.HEIC", "", "heic"],
    ["photo.jpg", "image/jpeg", "image"],
    ["logo.svg", "image/svg+xml", "picture"],
    ["old.bmp", "", "picture"],
    ["new.avif", "image/avif", "picture"],
    ["clip.mov", "video/quicktime", "video"],
    ["voice.ogg", "audio/ogg", "audio"],
    ["talk.srt", "", "subtitle"],
    ["notes.docx", "", null],
  ])("%s is %s", (name, type, kind) => {
    expect(detectKind(file(name, type))).toBe(kind)
  })

  it("trusts the browser's audio type over the extension (an audio-only .webm)", () => {
    expect(detectKind(file("recording.webm", "audio/webm"))).toBe("audio")
  })

  it("lets each tool take only its own kind of file", () => {
    const merge = getTool("merge-pdf")!
    expect(acceptsFile(merge, file("a.pdf"))).toBe(true)
    expect(acceptsFile(merge, file("a.jpg", "image/jpeg"))).toBe(false)
    expect(acceptsFile(getTool("share-link")!, file("anything.xyz"))).toBe(true)
  })

  it("describes what a tool takes in plain words", () => {
    expect(acceptLabel(getTool("share-link")!)).toBe("Any file")
    expect(acceptLabel(getTool("merge-pdf")!)).toMatch(/PDF/)
  })

  it("keeps server tools small and lets video tools take big files", () => {
    expect(maxFileSizeMB(getTool("ocr")!)).toBe(10)
    expect(maxFileSizeMB(getTool("compress-video")!)).toBe(500)
    expect(maxFileSizeMB(getTool("merge-pdf")!)).toBe(100)
  })

  it("suggests tools for a dropped file, the right kind first", () => {
    const suggested = suggestToolsForFile(file("form.pdf"))
    expect(suggested.length).toBeGreaterThan(3)
    expect(suggested[0].kinds).toContain("pdf")
    expect(suggested.at(-1)?.kinds).toContain("any")
  })
})

describe("search", () => {
  it("finds tools by name and keyword", () => {
    expect(searchTools("merge")[0].slug).toBe("merge-pdf")
    expect(searchTools("heic").map((t) => t.slug)).toContain("heic-to-jpg")
    expect(searchTools("whatsapp").length).toBeGreaterThan(0)
  })

  it("needs every word to match, and ignores case and spaces", () => {
    expect(scoreMatch("Merge PDF", [], "  MERGE  ")).toBeGreaterThan(0)
    expect(scoreMatch("Merge PDF", ["join"], "merge video")).toBe(0)
  })

  it("ranks a name match above a keyword match", () => {
    expect(scoreMatch("Compress PDF", ["smaller"], "compress")).toBeGreaterThan(scoreMatch("Split PDF", ["compress"], "compress"))
  })

  it("returns everything for an empty search and nothing for nonsense", () => {
    expect(searchTools("")).toHaveLength(tools.length)
    expect(searchTools("qwertyzxcv")).toEqual([])
  })
})

describe("handing a file to the next tool (Jugaad Mode)", () => {
  it("delivers files waiting for a tool once, when it opens", () => {
    const files = [file("a.pdf")]
    handOffFiles("merge-pdf", files)
    const received: File[][] = []
    const stop = receiveHandoffs("merge-pdf", (f) => received.push(f))
    expect(received).toEqual([files])
    stop()
    // nothing is delivered twice
    const again: File[][] = []
    receiveHandoffs("merge-pdf", (f) => again.push(f))()
    expect(again).toEqual([])
  })

  it("delivers straight away to a tool that is already open", () => {
    const received: File[][] = []
    const stop = receiveHandoffs("split-pdf", (f) => received.push(f))
    handOffFiles("split-pdf", [file("b.pdf")])
    expect(received).toHaveLength(1)
    stop()
  })
})
