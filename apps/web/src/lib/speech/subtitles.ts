// Subtitles and transcripts as plain data: reading SRT and VTT files, writing them, cutting long
// sentences to fit a screen, and finding the language. No browser features, so all of it is unit tested.

import { FriendlyError } from "@/lib/errors"

/** Something said, with its time in seconds */
export interface Segment {
  start: number
  end: number
  text: string
}

export type SubtitleLanguage = "en" | "ur" | "ar"

const two = (n: number) => String(n).padStart(2, "0")

/** 75.5 -> "00:01:15,500", the way SRT files write time */
export function srtClock(seconds: number) {
  const ms = Math.max(0, Math.round(seconds * 1000))
  return `${two(Math.floor(ms / 3_600_000))}:${two(Math.floor(ms / 60_000) % 60)}:${two(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, "0")}`
}

/** 75.5 -> "01:15", for reading (hours only when there are any) */
export function readingClock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(s / 3600)
  return `${hours ? `${hours}:` : ""}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
}

export function transcriptText(segments: Segment[], times: boolean) {
  return segments.map((s) => (times ? `[${readingClock(s.start)}] ${s.text}` : s.text)).join("\n")
}

/** Cuts words into lines of up to `max` characters */
function wrap(words: Word[], max: number): Word[][] {
  const lines: Word[][] = []
  let length = 0
  for (const word of words) {
    const line = lines.at(-1)
    if (line && length + 1 + word.text.length <= max) {
      line.push(word)
      length += 1 + word.text.length
    } else {
      lines.push([word])
      length = word.text.length
    }
  }
  return lines
}

interface Word {
  text: string
  start: number
  end: number
}

/**
 * Speech as subtitles: a new one starts with every sentence, and a long sentence becomes several of
 * about the same length, so no word is left on its own. Each word's time is its share of the piece it
 * was heard in.
 */
export function splitForScreen(segments: Segment[], maxChars: number): Segment[] {
  const punctuated = hasFullStops(segments)
  const sentences: Word[][] = []
  let open = false
  let heardUntil = 0
  for (const segment of segments) {
    // a pause always starts a new subtitle; so does every piece when there are no full stops to go by
    if (!punctuated || segment.start - heardUntil > 1) open = false
    heardUntil = segment.end
    const texts = segment.text.split(/\s+/).filter(Boolean)
    const total = texts.reduce((sum, text) => sum + text.length, 0) || 1
    let start = segment.start
    for (const text of texts) {
      const end = start + ((segment.end - segment.start) * text.length) / total
      if (!open) sentences.push([])
      sentences[sentences.length - 1].push({ text, start, end })
      open = !SENTENCE_END.test(text) || ABBREVIATION.test(text)
      start = end
    }
  }
  return sentences.flatMap((words) => {
    let lines = wrap(words, maxChars)
    // the narrowest lines that don't need one more subtitle: "...throw away small / details" becomes two even halves
    for (let max = maxChars - 1; lines.length > 1 && max > 8; max--) {
      const narrower = wrap(words, max)
      if (narrower.length > lines.length) break
      lines = narrower
    }
    return lines.map((line) => ({ start: line[0].start, end: line[line.length - 1].end, text: line.map((w) => w.text).join(" ") }))
  })
}

export function writeSrt(segments: Segment[]) {
  return segments.map((s, i) => `${i + 1}\n${srtClock(s.start)} --> ${srtClock(s.end)}\n${s.text}\n`).join("\n")
}

// VTT often leaves out the hours (00:05.120); SRT always has them (00:00:05,120)
const TIME = String.raw`(?:\d{1,3}:)?\d{1,2}:\d{2}[,.]\d{1,3}`
const TIMING = new RegExp(String.raw`^\s*(${TIME})\s*-->\s*(${TIME})`)

function seconds(time: string) {
  const [clock, fraction] = time.split(/[,.]/)
  return clock.split(":").reduce((total, part) => total * 60 + Number(part), 0) + Number(fraction.padEnd(3, "0")) / 1000
}

/** A subtitle file's bytes as text: UTF-8 or UTF-16 (Notepad), or the old Windows alphabets for older files */
export function decodeSubtitles(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes)
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes)
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder("windows-1252").decode(bytes)
  }
}

/** SRT or VTT to timed lines. Styling marks (<i>, {\an8}) are left out. */
export function readSubtitles(text: string): Segment[] {
  const cues: Segment[] = []
  const lines = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n")
  for (let i = 0; i < lines.length; i++) {
    const timing = TIMING.exec(lines[i])
    if (!timing) continue
    const body: string[] = []
    while (i + 1 < lines.length && lines[i + 1].trim() && !TIMING.test(lines[i + 1])) body.push(lines[++i])
    // a file without empty lines between subtitles: the next one's number was read as text
    if (i + 1 < lines.length && TIMING.test(lines[i + 1]) && /^\d+$/.test(body.at(-1)?.trim() ?? "")) body.pop()
    const words = body.join(" ").replace(/<[^>]*>|\{\\[^}]*\}/g, "").replace(/\s+/g, " ").trim()
    if (words) cues.push({ start: seconds(timing[1]), end: seconds(timing[2]), text: words })
  }
  if (!cues.length) throw new FriendlyError("No subtitles were found in this file. Use an SRT or VTT subtitle file.")
  return cues
}

/** English, Urdu or Arabic, from the letters used */
export function subtitleLanguage(texts: string[]): SubtitleLanguage {
  const letters = texts.join(" ").slice(0, 4000).match(/\p{L}/gu) ?? []
  const arabicScript = letters.filter((letter) => /[\u0600-\u06FF]/.test(letter)).length
  if (arabicScript < letters.length * 0.3 || !letters.length) return "en"
  // letters only Urdu uses: tte, ddal, rre, noon ghunna, bari ye, choti he, keheh, gaf, farsi ye
  return letters.some((letter) => /[\u0679\u0688\u0691\u06BA\u06D2\u06C1\u06A9\u06AF\u06CC]/.test(letter)) ? "ur" : "ar"
}

/** "Mr." and the like: a full stop that doesn't end the sentence */
const ABBREVIATION = /^["'(\u201C]*(?:Mr|Mrs|Ms|Dr|Prof|St|No|vs|etc|[A-Z])\.$/
const SENTENCE_END = /[.!?\u06D4\u061F\u2026]["'\u201D\u2019)]*$/

/** Whether a text marks where its sentences end (Urdu speech is often written down without full stops) */
const hasFullStops = (segments: Segment[]) => segments.filter((s) => SENTENCE_END.test(s.text)).length >= segments.length * 0.2

/** "Hello. How are you?" -> two sentences: the translation models expect one at a time */
export function splitSentences(text: string): string[] {
  const sentences: string[] = []
  let open = false
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (open) sentences[sentences.length - 1] += ` ${word}`
    else sentences.push(word)
    open = !SENTENCE_END.test(word) || ABBREVIATION.test(word)
  }
  return sentences
}

/**
 * Subtitles often cut one sentence over two or three lines, and half a sentence translates badly. This
 * finds the lines that belong together, as lists of line numbers. A file without full stops gives no
 * way to tell, so there every line stays on its own.
 */
export function sentenceGroups(cues: Segment[]): number[][] {
  const punctuated = hasFullStops(cues)
  const groups: number[][] = []
  cues.forEach((cue, i) => {
    const group = groups.at(-1)
    const last = group && cues[group[group.length - 1]]
    const goesOn =
      punctuated &&
      group &&
      last &&
      group.length < 4 &&
      !SENTENCE_END.test(last.text) &&
      cue.start - last.end < 1.5 &&
      // a new speaker, or a sound like [music]
      !/^[-\u2013\u2014[(\u266A]/.test(cue.text) &&
      !/[\])\u266A]$/.test(last.text) &&
      group.reduce((sum, n) => sum + cues[n].text.length, cue.text.length) < 220
    if (goesOn) group.push(i)
    else groups.push([i])
  })
  return groups
}

/**
 * For reading: joins pieces of one sentence into a line, as long as they follow each other and stay under
 * half a minute. Without full stops there is no telling, so the pieces stay as they were heard.
 */
export function intoSentences(segments: Segment[]): Segment[] {
  const punctuated = hasFullStops(segments)
  const out: Segment[] = []
  for (const segment of segments) {
    const last = out.at(-1)
    if (punctuated && last && !SENTENCE_END.test(last.text) && segment.start - last.end < 1.5 && segment.end - last.start < 30) {
      last.text += ` ${segment.text}`
      last.end = segment.end
    } else {
      out.push({ ...segment })
    }
  }
  return out
}

/** Shares a translated sentence out over its lines again, by how long each line was. Null when it has too few words. */
export function shareOut(sentence: string, lengths: number[]): string[] | null {
  const words = sentence.split(/\s+/).filter(Boolean)
  if (words.length < lengths.length) return null
  const total = lengths.reduce((a, b) => a + b, 0) || 1
  const lines: string[] = []
  let used = 0
  let passed = 0
  lengths.forEach((length, i) => {
    passed += length
    const left = lengths.length - i - 1
    const upTo = left === 0 ? words.length : Math.min(words.length - left, Math.max(used + 1, Math.round((passed / total) * words.length)))
    lines.push(words.slice(used, upTo).join(" "))
    used = upTo
  })
  return lines
}

/** Speech models sometimes get stuck and write the same words over and over; this keeps them once */
export function withoutLoops(text: string) {
  const words = text.split(/\s+/).filter(Boolean)
  const out: string[] = []
  for (let i = 0; i < words.length; ) {
    let skipped = false
    for (let size = 1; size <= 12 && i + size * 4 <= words.length; size++) {
      const phrase = words.slice(i, i + size).join(" ")
      let times = 1
      while (words.slice(i + size * times, i + size * (times + 1)).join(" ") === phrase) times++
      if (times >= 4) {
        out.push(phrase)
        i += size * times
        skipped = true
        break
      }
    }
    if (!skipped) out.push(words[i++])
  }
  return out.join(" ")
}

const MADE_UP = new Set(["you", "thank you", "thanks for watching", "thank you for watching", "bye", "so", "oh"])

/** Given music or noise, the model still writes something, nearly always one of a few phrases. True when that is all there is. */
export function onlyNoise(segments: Segment[], secondsOfSound: number) {
  const text = segments.map((s) => s.text).join(" ").toLowerCase().replace(/[^\p{L}\s]/gu, "").trim()
  return secondsOfSound >= 3 && MADE_UP.has(text)
}

/** Cleans what the speech model wrote: empty lines, stuck repeats, and times that run backwards */
export function tidySegments(segments: Segment[]): Segment[] {
  const out: Segment[] = []
  let same = 0
  for (const segment of segments) {
    const text = withoutLoops(segment.text.trim())
    if (!/[\p{L}\p{N}]/u.test(text)) continue
    const last = out.at(-1)
    same = last?.text === text ? same + 1 : 0
    // said twice is fine; the third time in a row is the model being stuck
    if (same >= 2) continue
    const start = Math.max(segment.start, last?.end ?? 0)
    out.push({ start, end: Math.max(segment.end, start + 0.3), text })
  }
  return out
}
