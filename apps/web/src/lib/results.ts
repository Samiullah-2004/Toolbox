// What a tool hands back, and the changes a person can make to it afterwards: a new name, corrected
// words, another subtitle format, one file out of a ZIP. No browser features, so all of it is unit tested.

import { srtClock, transcriptText, writeSrt, type Segment } from "@/lib/speech/subtitles"

export interface ToolResult {
  bytes: Uint8Array
  fileName: string
  type?: string
  /** One line about what happened, e.g. "3 files, 12 pages" */
  summary: string
  /** What to show on screen, for results the browser can't preview by itself (text, subtitles) */
  view?: ResultView
  /** The file to pass on to the next tool, when it isn't the result itself (a report about a document passes on the document) */
  handOff?: File
  /** Tools to suggest next for this particular result (Document Type Detection picks them by type) */
  next?: string[]
  /** The result as the tool made it, once the person has changed the words ("Undo my changes") */
  original?: ToolResult
}

export type ResultView =
  | { kind: "text"; text: string }
  /** Timed words: a transcript or subtitles. `format` is how they are saved, `formats` what can be picked instead. */
  | { kind: "cues"; cues: Segment[]; format: WordsFormat; formats: WordsFormat[] }
  | { kind: "facts"; title: string; items: { label: string; value: string }[] }
  | { kind: "link"; url: string; note: string }

/* ---------- Names ---------- */

/** "Form (signed).pdf" -> ["Form (signed)", ".pdf"] */
export function splitName(fileName: string): [string, string] {
  const dot = fileName.lastIndexOf(".")
  return dot > 0 ? [fileName.slice(0, dot), fileName.slice(dot)] : [fileName, ""]
}

/** What the person typed, without the characters Windows, Android or a Mac refuse in a file name. Empty when nothing is left. */
export function cleanFileName(typed: string) {
  return typed
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 120)
    .trim()
}

/** The result under a new name. The ending (.pdf) always stays, so the file still opens. */
export function renamed(result: ToolResult, typed: string): ToolResult {
  const extension = splitName(result.fileName)[1]
  let name = cleanFileName(typed)
  // typed the ending as well: don't add it twice
  if (extension && name.toLowerCase().endsWith(extension.toLowerCase())) name = cleanFileName(name.slice(0, -extension.length))
  return name ? { ...result, fileName: name + extension } : result
}

/* ---------- Words ---------- */

export type WordsFormat = "srt" | "vtt" | "timed" | "plain"

export const wordsFormats: Record<WordsFormat, { title: string; extension: string; type: string }> = {
  srt: { title: "SRT", extension: "srt", type: "application/x-subrip" },
  vtt: { title: "VTT", extension: "vtt", type: "text/vtt" },
  timed: { title: "With times", extension: "txt", type: "text/plain" },
  plain: { title: "Just the words", extension: "txt", type: "text/plain" },
}

export function writeVtt(cues: Segment[]) {
  const clock = (seconds: number) => srtClock(seconds).replace(",", ".")
  return `WEBVTT\n\n${cues.map((cue) => `${clock(cue.start)} --> ${clock(cue.end)}\n${cue.text}\n`).join("\n")}`
}

export function writeWords(cues: Segment[], format: WordsFormat) {
  if (format === "srt") return writeSrt(cues)
  if (format === "vtt") return writeVtt(cues)
  return transcriptText(cues, format === "timed")
}

/** Timed words as a result: the file is always written from the lines shown on screen */
export function wordsResult(
  { fileName, summary }: Pick<ToolResult, "fileName" | "summary">,
  cues: Segment[],
  format: WordsFormat,
  formats: WordsFormat[]
): ToolResult {
  const { extension, type } = wordsFormats[format]
  return {
    bytes: new TextEncoder().encode(writeWords(cues, format)),
    fileName: `${splitName(fileName)[0]}.${extension}`,
    type,
    summary,
    view: { kind: "cues", cues, format, formats },
  }
}

/** The words of a result, for copying and for sending as a message */
export function wordsOf(result: ToolResult): string | undefined {
  if (result.view?.kind === "text") return result.view.text
  if (result.view?.kind === "cues" && ["timed", "plain"].includes(result.view.format)) return writeWords(result.view.cues, result.view.format)
  return undefined
}

const changed = (from: ToolResult, to: ToolResult): ToolResult => ({ ...to, original: from.original ?? from })

export function withText(result: ToolResult, text: string): ToolResult {
  return changed(result, { ...result, bytes: new TextEncoder().encode(text), view: { kind: "text", text } })
}

export function withCues(result: ToolResult, cues: Segment[]): ToolResult {
  if (result.view?.kind !== "cues") return result
  // a line with no words left is not written to the file, but stays on screen while it is being typed
  const file = wordsResult(result, cues.filter((cue) => cue.text.trim()), result.view.format, result.view.formats)
  return changed(result, { ...result, bytes: file.bytes, view: { ...result.view, cues } })
}

/** Another way of saving the same words. This is not a change to the words, so there is nothing to undo. */
export function withFormat(result: ToolResult, format: WordsFormat): ToolResult {
  if (result.view?.kind !== "cues") return result
  const file = wordsResult(result, result.view.cues.filter((cue) => cue.text.trim()), format, result.view.formats)
  return { ...result, bytes: file.bytes, fileName: file.fileName, type: file.type, view: { ...result.view, format } }
}

/** Back to what the tool made, keeping the name and the format the person picked */
export function undone(result: ToolResult): ToolResult {
  if (!result.original) return result
  const name = splitName(result.fileName)[0] + splitName(result.original.fileName)[1]
  const first = { ...result.original, fileName: name }
  return result.view?.kind === "cues" ? withFormat(first, result.view.format) : first
}

/** "1:02.5", "00:01:02,500" or "62.5" -> 62.5. Null when it isn't a time. */
export function readClock(typed: string): number | null {
  const match = /^(?:(\d{1,3}):)?(?:(\d{1,3}):)?(\d{1,3})(?:[.,](\d{1,3}))?$/.exec(typed.trim())
  if (!match) return null
  const [, a, b, last, fraction] = match
  const [hours, minutes] = b === undefined ? [0, Number(a ?? 0)] : [Number(a), Number(b)]
  return hours * 3600 + minutes * 60 + Number(last) + Number((fraction ?? "").padEnd(3, "0")) / 1000
}

/* ---------- ZIP files ---------- */

export interface ZipItem {
  name: string
  size: number
}

/** What is inside a ZIP, without unpacking it */
export async function listZip(bytes: Uint8Array): Promise<ZipItem[]> {
  const { unzipSync } = await import("fflate")
  const items: ZipItem[] = []
  unzipSync(bytes, {
    filter: (entry) => {
      if (!entry.name.endsWith("/")) items.push({ name: entry.name, size: entry.originalSize })
      return false
    },
  })
  return items
}

/** One file out of a ZIP */
export async function takeFromZip(bytes: Uint8Array, name: string) {
  const { unzipSync } = await import("fflate")
  return unzipSync(bytes, { filter: (entry) => entry.name === name })[name]
}

const mimeTypes: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  bmp: "image/bmp",
  pdf: "application/pdf",
}

export const mimeFromName = (name: string) => mimeTypes[splitName(name)[1].slice(1).toLowerCase()] ?? "application/octet-stream"
