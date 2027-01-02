// Speech to Text, Subtitles and Translate Subtitles, on this device: this file gets the sound or the
// lines ready and runs the Web Workers that hold the AI models (workers/speech and workers/translate).
// Every job gets its own worker, closed at the end: that frees its memory and makes Cancel a real stop.

import { FriendlyError } from "@/lib/errors"
import { runMedia } from "@/lib/media/ffmpeg"
import { downloadSize, speechModels, translationRoute, type Model, type SpeechQuality } from "@/lib/speech/models"
import { knownPhrase } from "@/lib/speech/phrases"
import { cutAtPauses, pieceSeconds, SPEECH_RATE, type Piece } from "@/lib/speech/sound"
import { onlyNoise, sentenceGroups, shareOut, splitSentences, tidySegments, type Segment, type SubtitleLanguage } from "@/lib/speech/subtitles"

/* ---------- Messages to and from the workers ---------- */

type Stage = { stage: "download"; loaded: number; total: number } | { stage: "work"; fraction: number }
type Failed = { ok: false; message: string }

export interface SpeechRequest {
  model: Model
  samples: Int16Array
  pieces: Piece[]
  /** "ur", "en", or null to find it */
  language: string | null
}
export type SpeechResponse = Stage | Failed | { ok: true; segments: Segment[]; language: string }

export interface TranslateRequest {
  route: Model[]
  sentences: string[]
}
export type TranslateResponse = Stage | Failed | { ok: true; sentences: string[] }

/** How far a job is: 0 to 1, or null while there is nothing to count, with a line saying what is happening */
export type OnProgress = (fraction: number | null, label?: string) => void

/* ---------- Running a worker ---------- */

function explain(message: string, tooBig: string) {
  if (/fetch|network|load failed|could not locate|status/i.test(message)) {
    return "The download was interrupted. Check your internet connection and try again."
  }
  if (/memory|allocat|out of bounds|aborted\(/i.test(message)) return tooBig
  return "Something went wrong while working on your file. Reload the page and try again."
}

function runWorker<Done extends { ok: true }>(
  worker: Worker,
  request: SpeechRequest | TranslateRequest,
  { transfer = [], signal, onStage, tooBig }: { transfer?: Transferable[]; signal?: AbortSignal; onStage: (stage: Stage) => void; tooBig: string }
): Promise<Done> {
  return new Promise((resolve, reject) => {
    const finish = () => {
      signal?.removeEventListener("abort", onAbort)
      worker.terminate()
    }
    const onAbort = () => {
      finish()
      reject(new DOMException("Cancelled", "AbortError"))
    }
    worker.onmessage = (event: MessageEvent<Stage | Failed | Done>) => {
      const data = event.data
      if ("stage" in data) return onStage(data)
      finish()
      if (data.ok) return resolve(data)
      console.error("Speech worker failed:", data.message)
      reject(new FriendlyError(explain(data.message, tooBig)))
    }
    worker.onerror = (event) => {
      finish()
      console.error("Speech worker failed to start:", event.message)
      reject(new FriendlyError("The engine couldn't start. Check your internet connection, reload the page and try again."))
    }
    if (signal?.aborted) return onAbort()
    signal?.addEventListener("abort", onAbort, { once: true })
    worker.postMessage(request, transfer)
  })
}

/** Turns a worker's stages into the progress bar and the line above it */
function reportStages(models: Model[], name: string, working: string, onProgress?: OnProgress) {
  return (stage: Stage) => {
    if (stage.stage === "work") onProgress?.(stage.fraction, working)
    // arrived, but still being unpacked
    else if (stage.loaded >= stage.total) onProgress?.(null, `Getting the ${name} model ready`)
    else onProgress?.(stage.loaded / stage.total, `Downloading the ${name} model: ${downloadSize(models)}, only the first time`)
  }
}

/* ---------- Speech ---------- */

/** Longer recordings would keep a laptop busy for well over half an hour */
export const MAX_SPEECH_MINUTES = 60

export interface Heard {
  segments: Segment[]
  /** two-letter code: "ur", "en" */
  language: string
  /** length of the recording */
  seconds: number
}

/** Writes down what is said in an audio or video file, with times */
export async function hearSpeech(
  file: File,
  { language, quality, signal, onProgress }: { language: string | null; quality: SpeechQuality; signal?: AbortSignal; onProgress?: OnProgress }
): Promise<Heard> {
  onProgress?.(null, "Reading the sound")
  const [sound] = await runMedia({
    inputs: [file],
    args: ([input], out) => [
      "-t", String(MAX_SPEECH_MINUTES * 60 + 5),
      "-i", input,
      "-vn", "-map", "0:a:0", "-ac", "1", "-ar", String(SPEECH_RATE), "-f", "s16le",
      `${out}/sound.raw`,
    ],
    signal,
    onProgress: (fraction) => onProgress?.(fraction, "Reading the sound"),
  })
  // a copy, so the numbers start at an even address whatever ffmpeg handed over
  const samples = new Int16Array(sound.bytes.slice(0, sound.bytes.length & ~1).buffer)
  const seconds = samples.length / SPEECH_RATE
  if (seconds > MAX_SPEECH_MINUTES * 60 + 1) {
    throw new FriendlyError(`This recording is longer than ${MAX_SPEECH_MINUTES} minutes. Use Trim Audio or Trim Video to cut it into parts first.`)
  }
  const pieces = cutAtPauses(samples)
  const secondsOfSound = pieces.reduce((sum, piece) => sum + pieceSeconds(piece), 0)
  const nothing = "No speech was heard in this recording. Play it to check that the voice is loud enough."
  if (!pieces.length) throw new FriendlyError(nothing)

  const model = speechModels[quality]
  onProgress?.(null, "Getting the speech model ready")
  const heard = await runWorker<Extract<SpeechResponse, { ok: true }>>(
    new Worker(new URL("../../workers/speech.worker.ts", import.meta.url), { type: "module" }),
    { model, samples, pieces, language },
    {
      transfer: [samples.buffer],
      signal,
      onStage: reportStages([model], "speech", "Listening and writing", onProgress),
      tooBig:
        quality === "accurate"
          ? "Your device ran out of memory. Choose Quick, or close other tabs and apps, then try again."
          : "Your device ran out of memory. Close other tabs and apps, or try a shorter recording.",
    }
  )
  const segments = tidySegments(heard.segments)
  if (!segments.length || onlyNoise(segments, secondsOfSound)) throw new FriendlyError(nothing)
  return { segments, language: heard.language, seconds }
}

/* ---------- Translation ---------- */

/** The marks a language ends its sentences with */
function withLocalMarks(text: string, language: SubtitleLanguage) {
  if (language === "en") return text
  const marked = text.replace(/\s+(?=[.,?!\u06D4\u060C\u061F])/g, "").replace(/\?/g, "\u061F").replace(/,(?=\s|$)/g, "\u060C")
  return language === "ur" ? marked.replace(/(?<!\.)\.(?=["'\u201D]?(\s|$))/g, "\u06D4") : marked
}

/** Translates timed lines, keeping every time as it is */
export async function translateSubtitles(
  cues: Segment[],
  from: SubtitleLanguage,
  to: SubtitleLanguage,
  { signal, onProgress }: { signal?: AbortSignal; onProgress?: OnProgress } = {}
): Promise<Segment[]> {
  const route = translationRoute(from, to)
  if (!route.length) throw new FriendlyError("These subtitles are already in that language. Choose another one.")
  onProgress?.(null, "Getting the translation model ready")

  const translate = async (sentences: string[]) => {
    const { sentences: done } = await runWorker<Extract<TranslateResponse, { ok: true }>>(
      new Worker(new URL("../../workers/translate.worker.ts", import.meta.url), { type: "module" }),
      { route, sentences },
      {
        signal,
        onStage: reportStages(route, "translation", "Translating", onProgress),
        tooBig: "Your device ran out of memory. Close other tabs and apps, then try again.",
      }
    )
    return done
  }

  // whole sentences translate better than halves, so lines that belong together go in together
  const groups = sentenceGroups(cues)
  const parts = groups.map((group) =>
    splitSentences(group.map((n) => cues[n].text).join(" ")).map((text) => ({ text, result: knownPhrase(text, from, to) }))
  )
  const unknown = parts.flat().filter((part) => part.result === null)
  if (unknown.length) {
    const translated = await translate(unknown.map((part) => part.text))
    unknown.forEach((part, i) => (part.result = translated[i]))
  }
  const done = parts.map((group) => withLocalMarks(group.map((part) => part.result).join(" "), to))
  const out = cues.map((cue) => ({ ...cue }))
  groups.forEach((group, g) => {
    // a translation with fewer words than lines: the first line keeps all of it
    const lines = shareOut(done[g], group.map((n) => cues[n].text.length)) ?? [done[g]]
    group.forEach((n, i) => (out[n].text = lines[i] ?? ""))
    if (lines.length < group.length) out[group[0]].end = cues[group[group.length - 1]].end
  })
  return out.filter((cue) => cue.text)
}
