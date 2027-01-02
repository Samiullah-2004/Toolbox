import { zipSync } from "fflate"
import { describe, expect, it } from "vitest"
import {
  cleanFileName,
  listZip,
  mimeFromName,
  readClock,
  renamed,
  takeFromZip,
  undone,
  withCues,
  withFormat,
  withText,
  wordsOf,
  wordsResult,
  type ToolResult,
} from "@/lib/results"
import { readSubtitles } from "@/lib/speech/subtitles"

const read = (result: ToolResult) => new TextDecoder().decode(result.bytes)
const pdf: ToolResult = { bytes: new Uint8Array([1]), fileName: "Form (signed).pdf", type: "application/pdf", summary: "" }
const cues = [
  { start: 0, end: 1.5, text: "Hello there" },
  { start: 1.5, end: 3, text: "Good morning" },
]

describe("renaming a result", () => {
  it("keeps the ending, and doesn't add it twice", () => {
    expect(renamed(pdf, "My form").fileName).toBe("My form.pdf")
    expect(renamed(pdf, "My form.pdf").fileName).toBe("My form.pdf")
    expect(renamed(pdf, "Version 1.2").fileName).toBe("Version 1.2.pdf")
  })
  it("drops characters a computer refuses, and ignores an empty name", () => {
    expect(cleanFileName('a/b\\c:d*e?"f<g>h|i')).toBe("a b c d e f g h i")
    expect(renamed(pdf, " ../ ").fileName).toBe("Form (signed).pdf")
    expect(renamed(pdf, "   ").fileName).toBe("Form (signed).pdf")
  })
})

describe("changing the words of a result", () => {
  const srt = wordsResult({ fileName: "talk (subtitles).srt", summary: "" }, cues, "srt", ["srt", "vtt", "plain"])

  it("writes the file again from the edited lines", () => {
    const edited = withCues(srt, [{ ...cues[0], text: "Hello Ali" }, cues[1]])
    expect(read(edited)).toContain("Hello Ali")
    expect(readSubtitles(read(edited))).toHaveLength(2)
  })
  it("leaves a line with no words out of the file but keeps it on screen", () => {
    const edited = withCues(srt, [{ ...cues[0], text: " " }, cues[1]])
    expect(readSubtitles(read(edited))).toHaveLength(1)
    expect(edited.view?.kind === "cues" && edited.view.cues).toHaveLength(2)
  })
  it("saves the same lines as VTT or plain text, with the right ending", () => {
    const vtt = withFormat(srt, "vtt")
    expect(vtt.fileName).toBe("talk (subtitles).vtt")
    expect(read(vtt)).toMatch(/^WEBVTT\n\n00:00:00\.000 --> 00:00:01\.500\nHello there/)
    expect(readSubtitles(read(vtt))).toEqual(cues)
    expect(read(withFormat(srt, "plain"))).toBe("Hello there\nGood morning")
    expect(wordsOf(srt)).toBeUndefined()
    expect(wordsOf(withFormat(srt, "plain"))).toBe("Hello there\nGood morning")
  })
  it("goes back to the first version, keeping the new name and format", () => {
    const edited = withFormat(renamed(withCues(withCues(srt, [cues[0]]), []), "Week 1"), "vtt")
    const back = undone(edited)
    expect(back.fileName).toBe("Week 1.vtt")
    expect(readSubtitles(read(back))).toEqual(cues)
    expect(back.original).toBeUndefined()
  })
  it("does the same for plain text", () => {
    const text: ToolResult = { ...pdf, fileName: "scan.txt", type: "text/plain", view: { kind: "text", text: "one" }, bytes: new TextEncoder().encode("one") }
    const edited = withText(text, "two")
    expect(read(edited)).toBe("two")
    expect(read(undone(edited))).toBe("one")
  })
})

describe("reading a typed time", () => {
  it.each([
    ["00:01:02,500", 62.5],
    ["1:02.5", 62.5],
    ["62.5", 62.5],
    ["1:00:00", 3600],
    ["0:05", 5],
  ])("%s", (typed, seconds) => expect(readClock(typed)).toBe(seconds))
  it.each(["", "abc", "1:2:3:4", "1:", "-5"])("refuses %j", (typed) => expect(readClock(typed)).toBeNull())
})

describe("looking inside a ZIP", () => {
  const zip = zipSync({ "a.jpg": new Uint8Array([1, 2, 3]), "b (2).pdf": new Uint8Array([4]) })
  it("lists the files and takes one out", async () => {
    expect(await listZip(zip)).toEqual([
      { name: "a.jpg", size: 3 },
      { name: "b (2).pdf", size: 1 },
    ])
    expect([...(await takeFromZip(zip, "b (2).pdf"))]).toEqual([4])
  })
  it("knows the type from the name", () => {
    expect(mimeFromName("Photo 1.JPG")).toBe("image/jpeg")
    expect(mimeFromName("thing.xyz")).toBe("application/octet-stream")
  })
})
