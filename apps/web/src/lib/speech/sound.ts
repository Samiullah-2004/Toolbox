// Getting a recording ready for the speech model, which hears at most 30 seconds at a time.

/** The rate the speech model listens at */
export const SPEECH_RATE = 16000

const FRAME = SPEECH_RATE / 10 // loudness is measured every tenth of a second
const LONGEST = 270 // frames in one piece: 27 seconds, as the model gets careless near its limit of 30
const EARLIEST = 180 // look for a pause to cut at after 18 seconds

/** How loud each tenth of a second is, from 0 to 1. `full` is the largest number a sample can be. */
export function loudness(samples: Int16Array | Float32Array, full = 32768): Float32Array {
  const frames = new Float32Array(Math.ceil(samples.length / FRAME))
  for (let f = 0; f < frames.length; f++) {
    const end = Math.min(samples.length, (f + 1) * FRAME)
    let sum = 0
    for (let i = f * FRAME; i < end; i++) sum += (samples[i] / full) ** 2
    frames[f] = Math.sqrt(sum / Math.max(1, end - f * FRAME))
  }
  return frames
}

/** The level that counts as sound in this recording, so a quiet phone recording isn't taken for silence */
function soundLevel(frames: Float32Array) {
  const sorted = Float32Array.from(frames).sort()
  return Math.max(0.0015, sorted[Math.floor((sorted.length - 1) * 0.95)] * 0.08)
}

/** Part of a recording, as sample numbers */
export interface Span {
  start: number
  end: number
}

/** What the model hears in one go: up to 27 seconds of sound, with the long silences between its parts left out */
export type Piece = Span[]

/**
 * Cuts a recording into pieces the model can hear, in the pauses between words. Silences longer than a
 * second are left out first: given silence, the model makes words up or misses the ones next to it.
 */
export function cutAtPauses(samples: Int16Array): Piece[] {
  const frames = loudness(samples)
  if (!frames.length) return []
  const heard = soundLevel(frames)

  // the parts with sound in them, joined over short pauses, with a moment of quiet kept on both sides
  const kept: number[] = []
  let f = 0
  while (f < frames.length) {
    if (frames[f] < heard) {
      f++
      continue
    }
    const first = f
    let last = f
    let loudFrames = 0
    for (; f < frames.length && f - last <= 11; f++) {
      if (frames[f] < heard) continue
      last = f
      loudFrames++
    }
    f = last + 1
    // a click or a knock is not speech
    if (loudFrames < 3) continue
    for (let n = Math.max(first - 3, (kept.at(-1) ?? -1) + 1); n <= Math.min(frames.length - 1, last + 3); n++) kept.push(n)
  }

  const pieces: Piece[] = []
  let from = 0
  while (from < kept.length) {
    let to = kept.length
    if (to - from > LONGEST) {
      to = from + LONGEST
      let quietest = Infinity
      for (let n = from + EARLIEST; n < from + LONGEST - 1; n++) {
        // two frames together, so a gap inside a word doesn't count as a pause
        const level = frames[kept[n]] + frames[kept[n + 1]]
        if (level <= quietest) {
          quietest = level
          to = n + 1
        }
      }
    }
    const piece: Piece = []
    for (let n = from; n < to; n++) {
      const start = kept[n] * FRAME
      const span = piece.at(-1)
      if (span?.end === start) span.end = start + FRAME
      else piece.push({ start, end: start + FRAME })
    }
    piece[piece.length - 1].end = Math.min(samples.length, piece[piece.length - 1].end)
    pieces.push(piece)
    from = to
  }
  return pieces
}

export const pieceSeconds = (piece: Piece) => piece.reduce((sum, span) => sum + span.end - span.start, 0) / SPEECH_RATE

/** The piece's sound, joined up, as the numbers from -1 to 1 the model takes */
export function pieceSound(samples: Int16Array, piece: Piece): Float32Array {
  const sound = new Float32Array(piece.reduce((sum, span) => sum + span.end - span.start, 0))
  let at = 0
  for (const span of piece) for (let i = span.start; i < span.end; i++) sound[at++] = samples[i] / 32768
  return sound
}

/** A stretch to listen to again, in seconds. `line` is the written line it would replace, if there is one. */
export interface Doubt {
  start: number
  end: number
  line?: number
}

/**
 * The model sometimes skips a sentence, mostly at the end of a piece. Either no text covers that stretch,
 * or the line before it is stretched over it ("and video." lasting four seconds). This finds both: clear
 * sound without text, and lines with far too few letters for how long the voice goes on.
 */
export function doubtfulParts(sound: Float32Array, written: { start: number; end: number; text: string }[]): Doubt[] {
  const frames = loudness(sound, 1)
  if (!frames.length) return []
  const heard = soundLevel(frames)
  const voiced = (start: number, end: number) =>
    frames.subarray(Math.floor(start * 10), Math.floor(end * 10)).reduce((count, level) => count + (level >= heard ? 0.1 : 0), 0)
  const length = sound.length / SPEECH_RATE
  const doubts: Doubt[] = []
  let from = 0
  for (const [line, part] of written.entries()) {
    if (part.start - from >= 1.2 && voiced(from, part.start) > 0.95) doubts.push({ start: from, end: part.start })
    // people speak 10 to 20 letters a second, and slow speakers pause (which is not counted here)
    if (voiced(part.start, part.end) - part.text.length / 6 > 1.2) doubts.push({ start: part.start, end: part.end, line })
    from = Math.max(from, part.end)
  }
  if (length - from >= 1.2 && voiced(from, length) > 0.95) doubts.push({ start: from, end: length })
  return doubts
}

/** A moment in the piece as a moment in the whole recording, in seconds. Where two parts meet, "end" means the earlier one. */
export function recordingTime(piece: Piece, seconds: number, edge: "start" | "end"): number {
  let left = Math.max(0, seconds * SPEECH_RATE)
  for (const [i, span] of piece.entries()) {
    const length = span.end - span.start
    if (left < length || (edge === "end" && left <= length) || i === piece.length - 1) return (span.start + Math.min(left, length)) / SPEECH_RATE
    left -= length
  }
  return 0
}
