import { describe, expect, it } from "vitest"
import { outputName } from "@/lib/download"
import { formatBytes, whenText } from "@/lib/format"
import { formatTime, parseTime, compressSettings } from "@/lib/media/commands"
import { documentPhrase, fileKindLabel, readSrt } from "@/lib/text"

describe("formatBytes: sizes people can read", () => {
  it.each([
    [0, "0 B"],
    [512, "512 B"],
    [1024, "1.0 KB"],
    [1536, "1.5 KB"],
    [100 * 1024, "100 KB"],
    [1_048_500, "1.0 MB"], // rounds first, so not "1024 KB"
    [16 * 1024 * 1024, "16 MB"],
    [3 * 1024 ** 3, "3.0 GB"],
  ])("%i bytes is %s", (bytes, text) => {
    expect(formatBytes(bytes)).toBe(text)
  })
})

describe("whenText", () => {
  it("names the day, date and time", () => {
    const text = whenText(Date.UTC(2026, 10, 28, 10, 45) / 1000)
    expect(text).toMatch(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) \d{1,2} [A-Z][a-z]+(,| at) \d{1,2}:\d{2} (am|pm)$/)
  })
})

describe("outputName: result file names say what happened", () => {
  it("adds the label before the extension", () => {
    expect(outputName("Scholarship form.pdf", "merged")).toBe("Scholarship form (merged).pdf")
    expect(outputName("clip.MOV", "small", "mp4")).toBe("clip (small).mp4")
  })

  it("keeps dots inside the name, and copes with no name", () => {
    expect(outputName("v1.2 notes.pdf", "split")).toBe("v1.2 notes (split).pdf")
    expect(outputName(".pdf", "merged")).toBe("document (merged).pdf")
  })
})

describe("times for trimming", () => {
  it("formats seconds", () => {
    expect(formatTime(75.5)).toBe("1:15.5")
    expect(formatTime(3725, false)).toBe("1:02:05")
    expect(formatTime(-3)).toBe("0:00.0")
  })

  it.each([
    ["12", 12],
    ["1:05", 65],
    ["1:05.5", 65.5],
    ["0:01:05", 65],
  ])("reads %j as %d seconds", (text, seconds) => {
    expect(parseTime(text)).toBe(seconds)
  })

  it.each(["", "abc", "1:2:3:4", "-5", "1:-2", "1,5"])("refuses %j", (text) => {
    expect(parseTime(text)).toBeNull()
  })

  it("formatTime and parseTime agree", () => {
    for (const seconds of [0, 9.5, 59.9, 61, 3599.5]) expect(parseTime(formatTime(seconds))).toBeCloseTo(seconds, 1)
  })
})

describe("compressSettings: fitting a video into a size", () => {
  it("gives more picture quality for more room", () => {
    const small = compressSettings(8 * 1024 * 1024, 60)
    const big = compressSettings(64 * 1024 * 1024, 60)
    expect(big.videoBits).toBeGreaterThan(small.videoBits)
    expect(big.height).toBeGreaterThanOrEqual(small.height)
  })

  it("never asks for an impossible bitrate, and warns when it is very tight", () => {
    const tight = compressSettings(1024 * 1024, 600)
    expect(tight.videoBits).toBeGreaterThanOrEqual(60_000)
    expect(tight.veryTight).toBe(true)
  })

  it("copes with a video of no length", () => {
    expect(Number.isFinite(compressSettings(1024 * 1024, 0).videoBits)).toBe(true)
  })
})

describe("readSrt: subtitles shown on the page", () => {
  const srt = "1\n00:00:01,000 --> 00:00:03,500\nHello class\n\n2\n00:00:04,000 --> 00:00:06,000\nTwo lines\nof text\n"

  it("reads each subtitle with its times", () => {
    expect(readSrt(srt)).toEqual([
      { start: "00:00:01", end: "00:00:03", text: "Hello class" },
      { start: "00:00:04", end: "00:00:06", text: "Two lines\nof text" },
    ])
  })

  it("reads Windows line endings too", () => {
    expect(readSrt(srt.replace(/\n/g, "\r\n"))).toHaveLength(2)
  })

  it("gives nothing for something that isn't subtitles", () => {
    expect(readSrt("just some words")).toEqual([])
  })
})

describe("wording", () => {
  it.each([
    ["Invoice", "an invoice"],
    ["CNIC", "a CNIC"],
    ["CV or resume", "a CV or resume"],
    ["Fee challan", "a fee challan"],
    ["Bank statement", "a bank statement"],
    ["", "a document"],
  ])("%j becomes %j", (label, phrase) => {
    expect(documentPhrase(label)).toBe(phrase)
  })

  it("names a file's kind from its extension", () => {
    expect(fileKindLabel("notes.txt")).toBe("TXT file")
    expect(fileKindLabel("Photo.JPEG")).toBe("JPEG file")
    expect(fileKindLabel("README")).toBe("File")
    expect(fileKindLabel("archive.reallylong")).toBe("File")
  })
})
