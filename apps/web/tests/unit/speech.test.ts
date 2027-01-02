import { afterEach, describe, expect, it, vi } from "vitest"
import { downloadSize, speechModels, translationRoute } from "@/lib/speech/models"
import { knownPhrase } from "@/lib/speech/phrases"
import { cutAtPauses, doubtfulParts, pieceSeconds, pieceSound, recordingTime, SPEECH_RATE, type Piece } from "@/lib/speech/sound"
import {
  decodeSubtitles,
  intoSentences,
  onlyNoise,
  readingClock,
  readSubtitles,
  sentenceGroups,
  shareOut,
  splitForScreen,
  splitSentences,
  srtClock,
  subtitleLanguage,
  tidySegments,
  transcriptText,
  withoutLoops,
  writeSrt,
} from "@/lib/speech/subtitles"
import { modelFetch } from "@/workers/model-fetch"

const cue = (start: number, end: number, text: string) => ({ start, end, text })

describe("times", () => {
  it("writes them the SRT way", () => {
    expect(srtClock(75.5)).toBe("00:01:15,500")
    expect(srtClock(3661.0004)).toBe("01:01:01,000")
    expect(srtClock(59.9999)).toBe("00:01:00,000")
  })
  it("writes them for reading, with hours only when needed", () => {
    expect(readingClock(3.9)).toBe("00:03")
    expect(readingClock(3725)).toBe("1:02:05")
  })
  it("makes a transcript with or without times", () => {
    expect(transcriptText([cue(3, 5, "Hello"), cue(65, 66, "Bye")], true)).toBe("[00:03] Hello\n[01:05] Bye")
    expect(transcriptText([cue(3, 5, "Hello")], false)).toBe("Hello")
  })
})

describe("reading subtitle files", () => {
  it("reads SRT with Windows line ends and styling", () => {
    const text = "1\r\n00:00:01,000 --> 00:00:03,250\r\n<i>Hello</i>\r\nthere\r\n\r\n2\r\n00:00:04,000 --> 00:00:05,000\r\n{\\an8}Bye\r\n"
    expect(readSubtitles(text)).toEqual([cue(1, 3.25, "Hello there"), cue(4, 5, "Bye")])
  })
  it("reads VTT without hours, with settings after the time", () => {
    expect(readSubtitles("WEBVTT\n\n00:05.120 --> 00:07.000 align:start\nHi\n")).toEqual([cue(5.12, 7, "Hi")])
  })
  it("reads a file with no empty lines between subtitles", () => {
    expect(readSubtitles("1\n00:00:01,000 --> 00:00:02,000\nOne\n2\n00:00:02,000 --> 00:00:03,000\nTwo")).toEqual([cue(1, 2, "One"), cue(2, 3, "Two")])
  })
  it("keeps a subtitle that is a number", () => {
    expect(readSubtitles("1\n00:00:01,000 --> 00:00:02,000\n42\n\n2\n00:00:02,000 --> 00:00:03,000\nTwo")[0].text).toBe("42")
  })
  it("says so when there are none", () => {
    expect(() => readSubtitles("just some notes")).toThrow("No subtitles were found in this file")
  })
  it("reads UTF-16 and old Windows files", () => {
    expect(decodeSubtitles(new Uint8Array([0xff, 0xfe, 0x48, 0, 0x69, 0]))).toBe("Hi")
    expect(decodeSubtitles(new Uint8Array([0x63, 0x61, 0x66, 0xe9]))).toBe("caf\u00e9")
  })
  it("comes back the same after writing", () => {
    const cues = [cue(1, 2.5, "One"), cue(3, 4, "Two")]
    expect(readSubtitles(writeSrt(cues))).toEqual(cues)
  })
})

describe("finding the language", () => {
  it.each([
    [["Hello, how are you?"], "en"],
    [["\u0622\u067E \u06A9\u06CC\u0633\u06D2 \u06C1\u06CC\u06BA\u061F"], "ur"],
    [["\u0643\u064A\u0641 \u062D\u0627\u0644\u0643\u061F"], "ar"],
    [["123 ..."], "en"],
  ])("%s", (texts, language) => expect(subtitleLanguage(texts)).toBe(language))
})

describe("fitting the screen", () => {
  it("cuts long sentences and shares the time out", () => {
    const cues = splitForScreen([cue(0, 10, "one two three four five six seven eight nine ten")], 20)
    expect(cues.every((c) => c.text.length <= 20)).toBe(true)
    expect(cues.map((c) => c.text).join(" ")).toBe("one two three four five six seven eight nine ten")
    expect(cues[0].start).toBe(0)
    expect(cues.at(-1)!.end).toBeCloseTo(10)
    cues.slice(1).forEach((c, i) => expect(c.start).toBeCloseTo(cues[i].end))
  })
  it("starts a new subtitle with every sentence, and leaves no word on its own", () => {
    const cues = splitForScreen(
      [cue(0, 5, "Good morning everyone. Ask Mr. Khan. When we save a photo, the computer can throw away small details"), cue(5, 7, "that the eye does not notice.")],
      32
    )
    expect(cues.map((c) => c.text).slice(0, 2)).toEqual(["Good morning everyone.", "Ask Mr. Khan."])
    expect(cues.every((c) => c.text.length <= 32)).toBe(true)
    expect(cues.slice(2).every((c) => c.text.includes(" "))).toBe(true)
  })
  it("never joins over a pause, or over pieces of speech without full stops", () => {
    expect(splitForScreen([cue(0, 1, "wait"), cue(5, 6, "now.")], 32)).toHaveLength(2)
    expect(splitForScreen([cue(0, 1, "one"), cue(1, 2, "two")], 32)).toHaveLength(2)
  })
})

describe("whole sentences for translating", () => {
  it("joins lines until the sentence ends", () => {
    const cues = [cue(0, 1, "Many students in"), cue(1, 2, "Pakistan use the web."), cue(2, 3, "Good."), cue(3, 4, "- You too"), cue(4, 5, "- Yes")]
    expect(sentenceGroups(cues)).toEqual([[0, 1], [2], [3], [4]])
  })
  it("doesn't join over a long pause, or in a file without full stops", () => {
    expect(sentenceGroups([cue(0, 1, "Wait for"), cue(9, 10, "it.")])).toEqual([[0], [1]])
    expect(sentenceGroups([cue(0, 1, "one"), cue(1, 2, "two"), cue(2, 3, "three")])).toEqual([[0], [1], [2]])
  })
  it("makes transcript lines that end with the sentence, without joining over a pause", () => {
    const segments = [cue(0, 5, "Each pixel has red,"), cue(5, 9, "green and blue."), cue(9, 12, "Next week"), cue(20, 22, "we stop.")]
    expect(intoSentences(segments).map((s) => s.text)).toEqual(["Each pixel has red, green and blue.", "Next week", "we stop."])
    expect(segments[0].text).toBe("Each pixel has red,")
  })
  it("leaves a transcript without full stops in its timed pieces", () => {
    expect(intoSentences([cue(0, 3, "one two"), cue(3, 6, "three"), cue(6, 9, "four")])).toHaveLength(3)
  })
  it("translates sentence by sentence, without tripping over Mr. and Dr.", () => {
    expect(splitSentences("Hello. How are you, Mr. Khan? I am 3.5 years late!")).toEqual(["Hello.", "How are you, Mr. Khan?", "I am 3.5 years late!"])
    expect(splitSentences("no full stop")).toEqual(["no full stop"])
  })
  it("knows everyday greetings, and only those", () => {
    expect(knownPhrase("Good morning, everyone!", "en", "ur")).toBe("\u0633\u0628 \u06A9\u0648 \u0635\u0628\u062D \u0628\u062E\u06CC\u0631!")
    expect(knownPhrase("\u0627\u0644\u0633\u0644\u0627\u0645 \u0639\u0644\u06CC\u06A9\u0645\u06D4", "ur", "en")).toBe("Peace be upon you.")
    expect(knownPhrase("Good morning is a greeting.", "en", "ur")).toBeNull()
  })
  it("shares the words out again, a word at least for every line", () => {
    expect(shareOut("a b c d e f", [10, 20])).toEqual(["a b", "c d e f"])
    expect(shareOut("a b c", [100, 1, 1])).toEqual(["a", "b", "c"])
    expect(shareOut("a", [5, 5])).toBeNull()
  })
})

describe("cleaning what the model wrote", () => {
  it("keeps a stuck phrase once and leaves normal repeats alone", () => {
    expect(withoutLoops("so I went to I went to I went to I went to school")).toBe("so I went to school")
    expect(withoutLoops("no no no, very very good")).toBe("no no no, very very good")
  })
  it("knows the words it makes up for music and noise", () => {
    expect(onlyNoise([cue(0, 4, " you")], 4)).toBe(true)
    expect(onlyNoise([cue(0, 1, "Thank you.")], 1)).toBe(false)
    expect(onlyNoise([cue(0, 9, "Thank you for the tea.")], 9)).toBe(false)
  })
  it("drops empty lines, a line said three times over, and overlaps", () => {
    const out = tidySegments([cue(0, 2, " Hi "), cue(1, 3, "..."), cue(1.5, 4, "Yes"), cue(4, 5, "Yes"), cue(5, 6, "Yes"), cue(6, 7, "Yes")])
    expect(out).toEqual([cue(0, 2, "Hi"), cue(2, 4, "Yes"), cue(4, 5, "Yes")])
  })
})

describe("cutting a recording at its pauses", () => {
  const make = (parts: [seconds: number, level: number][]) => {
    const total = parts.reduce((sum, [s]) => sum + s, 0) * SPEECH_RATE
    const samples = new Int16Array(total)
    let at = 0
    for (const [s, level] of parts) for (let i = 0; i < s * SPEECH_RATE; i++) samples[at++] = i % 2 ? level : -level
    return samples
  }
  const inSeconds = (pieces: Piece[]) => pieces.map((p) => p.map((s) => [s.start / SPEECH_RATE, s.end / SPEECH_RATE]))

  it("finds nothing in silence", () => {
    expect(cutAtPauses(new Int16Array(SPEECH_RATE * 5))).toEqual([])
    expect(cutAtPauses(new Int16Array(0))).toEqual([])
  })
  it("cuts in the pause, never in the words", () => {
    const [first, second, ...more] = inSeconds(cutAtPauses(make([[24, 5000], [1, 0], [20, 5000]])))
    expect(more).toEqual([])
    expect(first[0][0]).toBe(0)
    expect(first[0][1]).toBeGreaterThanOrEqual(24)
    expect(first[0][1]).toBeLessThanOrEqual(25)
    expect(second).toEqual([[first[0][1], 45]])
  })
  it("never makes a piece longer than the model can hear, and loses nothing of steady speech", () => {
    const pieces = cutAtPauses(make([[100, 5000]]))
    expect(pieces.every((p) => pieceSeconds(p) <= 27)).toBe(true)
    expect(pieces.reduce((sum, p) => sum + pieceSeconds(p), 0)).toBeCloseTo(100)
  })
  it("hears a quiet recording and skips long silence", () => {
    const pieces = inSeconds(cutAtPauses(make([[60, 0], [5, 150], [60, 0]])))
    expect(pieces).toEqual([[[59.7, 65.3]]])
  })
  it("leaves the silence between two sentences out, and puts the times back", () => {
    const samples = make([[4, 5000], [20, 0], [6, 5000]])
    const [piece, ...more] = cutAtPauses(samples)
    expect(more).toEqual([])
    expect(inSeconds([piece])).toEqual([[[0, 4.3], [23.7, 30]]])
    expect(pieceSound(samples, piece)).toHaveLength(Math.round(10.6 * SPEECH_RATE))
    expect(recordingTime(piece, 2, "start")).toBe(2)
    expect(recordingTime(piece, 4.3, "end")).toBeCloseTo(4.3)
    expect(recordingTime(piece, 4.3, "start")).toBeCloseTo(23.7)
    expect(recordingTime(piece, 99, "end")).toBe(30)
  })
})

describe("sentences the model skipped", () => {
  const sound = (parts: [seconds: number, level: number][]) => Float32Array.from(parts.flatMap(([s, level]) => Array.from({ length: s * SPEECH_RATE }, (_, i) => (i % 2 ? level : -level))))
  const line = (start: number, end: number, letters = (end - start) * 14) => cue(start, end, "x".repeat(Math.round(letters)))
  it("finds sound without words, at the end or in between", () => {
    const all = sound([[10, 0.2]])
    expect(doubtfulParts(all, [line(0, 6)])).toEqual([{ start: 6, end: 10 }])
    expect(doubtfulParts(all, [line(0, 3), line(7, 10)])).toEqual([{ start: 3, end: 7 }])
    expect(doubtfulParts(all, [])).toEqual([{ start: 0, end: 10 }])
  })
  it("finds a short line stretched over a sentence that was left out", () => {
    expect(doubtfulParts(sound([[10, 0.2]]), [line(0, 6), cue(6, 10, "and video.")])).toEqual([{ start: 6, end: 10, line: 1 }])
  })
  it("leaves silence, short gaps and slow speakers alone", () => {
    expect(doubtfulParts(sound([[5, 0.2], [5, 0]]), [line(0, 5)])).toEqual([])
    expect(doubtfulParts(sound([[1, 0.2], [4, 0]]), [cue(0, 5, "Well...")])).toEqual([])
    expect(doubtfulParts(sound([[10, 0.2]]), [line(0, 5), line(5.8, 9.5)])).toEqual([])
  })
})

describe("the models", () => {
  it("shows honest download sizes", () => {
    expect(downloadSize([speechModels.quick])).toBe("77 MB")
    expect(downloadSize([speechModels.accurate])).toBe("249 MB")
  })
  it("goes through English when there is no direct model", () => {
    expect(translationRoute("ur", "ur")).toEqual([])
    expect(translationRoute("en", "ur")).toHaveLength(1)
    expect(translationRoute("ur", "ar").map((m) => m.id)).toEqual(["fintutto/opus-mt-ur-en", "Xenova/opus-mt-en-ar"])
  })
})

describe("downloads that survive a weak connection", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
  const file = Uint8Array.from({ length: 1000 }, (_, i) => i % 251)
  /** A server that drops the connection after `each` bytes, every time */
  const flaky = (each: number, { ranges = true, broken = 0 } = {}) => {
    let failures = broken
    return vi.fn(async (_url: unknown, init?: RequestInit) => {
      if (failures-- > 0) throw new TypeError("Failed to fetch")
      const range = new Headers(init?.headers).get("Range")
      const from = ranges && range ? Number(/(\d+)-/.exec(range)![1]) : 0
      let at = from
      // without ranges, get further every time so it can finish
      const stop = ranges ? from + each : file.length
      const body = new ReadableStream<Uint8Array>({
        pull(c) {
          if (at >= file.length) return c.close()
          if (at >= stop) return c.error(new TypeError("network error"))
          const next = Math.min(at + 100, stop, file.length)
          c.enqueue(file.slice(at, next))
          at = next
        },
      })
      return new Response(body, { status: from ? 206 : 200, headers: { "Content-Length": String(file.length - from) } })
    })
  }

  /** Lets the waiting between tries pass at once */
  const quickly = async <T,>(work: Promise<T>) => {
    let over = false
    const done = work.finally(() => (over = true))
    done.catch(() => {})
    for (let i = 0; i < 400 && !over; i++) await vi.advanceTimersByTimeAsync(250)
    return done
  }

  it("carries on from where it stopped", async () => {
    vi.useFakeTimers()
    const server = flaky(300)
    vi.stubGlobal("fetch", server)
    let heard = 0
    const response = await quickly(modelFetch((n) => (heard += n))("https://x/model.onnx"))
    expect(new Uint8Array(await quickly(response.arrayBuffer()))).toEqual(file)
    expect(heard).toBe(1000)
    expect(server.mock.calls.map(([, init]) => new Headers(init?.headers).get("Range"))).toEqual([null, "bytes=300-", "bytes=600-", "bytes=900-"])
  })

  it("gets a server that can't continue to start again, without repeating bytes", async () => {
    vi.useFakeTimers()
    let calls = 0
    vi.stubGlobal("fetch", async () => {
      const whole = calls++ > 0
      const body = new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(file.slice(0, whole ? 1000 : 400))
          if (whole) c.close()
        },
        pull(c) {
          if (!whole) c.error(new TypeError("network error"))
        },
      })
      return new Response(body, { status: 200, headers: { "Content-Length": "1000" } })
    })
    const response = await quickly(modelFetch(() => {})("https://x/model.onnx"))
    expect(new Uint8Array(await quickly(response.arrayBuffer()))).toEqual(file)
  })

  it("doesn't use the internet to ask whether a word list exists", async () => {
    const server = flaky(1000)
    vi.stubGlobal("fetch", server)
    const response = await modelFetch(() => {})("https://x/resolve/main/tokenizer_config.json", { headers: { Range: "bytes=0-0" } })
    expect(response.status).toBe(206)
    expect(server).not.toHaveBeenCalled()
  })

  it("tries again when the first request fails", async () => {
    vi.useFakeTimers()
    vi.stubGlobal("fetch", flaky(1000, { broken: 2 }))
    const response = await quickly(modelFetch(() => {})("https://x/config.json"))
    expect((await response.arrayBuffer()).byteLength).toBe(1000)
  })

  it("gives up in the end when there is no internet", async () => {
    vi.useFakeTimers()
    vi.stubGlobal("fetch", flaky(1000, { broken: Infinity }))
    await expect(quickly(modelFetch(() => {})("https://x/model.onnx"))).rejects.toThrow("Failed to fetch")
  })
})
