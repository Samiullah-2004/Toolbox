// Sample results for tools whose server isn't built yet (Weeks 5-7). The screens are real, so people
// can try every step; at the end they get one of these example files, clearly marked as a sample.

/** Waits like a real job would, with progress, and stops when cancelled */
export async function simulateWork(signal: AbortSignal, onProgress: (fraction: number) => void, ms = 2400) {
  const steps = 24
  for (let i = 1; i <= steps; i++) {
    signal.throwIfAborted()
    await new Promise((resolve) => setTimeout(resolve, ms / steps))
    onProgress(i / steps)
  }
  signal.throwIfAborted()
}

const encode = (text: string) => new TextEncoder().encode(text)

/* ---------- PDF ---------- */

export interface PdfLine {
  text: string
  size?: number
  bold?: boolean
  /** blacked out, like a redacted detail */
  hidden?: boolean
}

/** A simple A4 PDF with lines of English text (sample PDFs use the built-in fonts, which have no Urdu) */
export async function samplePdf(lines: PdfLine[]) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib")
  const doc = await PDFDocument.create()
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const page = doc.addPage([595, 842])
  let y = 780
  for (const line of lines) {
    const size = line.size ?? 12
    const font = line.bold ? bold : regular
    page.drawText(line.text, { x: 56, y, size, font, color: rgb(0.12, 0.14, 0.2) })
    if (line.hidden) {
      page.drawRectangle({ x: 52, y: y - 4, width: font.widthOfTextAtSize(line.text, size) + 8, height: size + 8, color: rgb(0, 0, 0) })
    }
    y -= size * 1.9
  }
  return doc.save()
}

/* ---------- Subtitles (.srt) ---------- */

export interface Cue {
  start: string
  end: string
  text: string
}

/** "00:00:01,200" style times; SRT wants commas before the milliseconds */
export const srt = (cues: Cue[]) => encode(cues.map((cue, i) => `${i + 1}\n${cue.start} --> ${cue.end}\n${cue.text}\n`).join("\n"))

/* ---------- Audio (.wav) ---------- */

/** A soft two-note chime, as a stand-in for audio a server will make */
export function sampleWav(seconds = 1.6) {
  const rate = 22050
  const count = Math.floor(rate * seconds)
  const bytes = new Uint8Array(44 + count * 2)
  const view = new DataView(bytes.buffer)
  const text = (at: number, value: string) => [...value].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)))
  text(0, "RIFF")
  view.setUint32(4, 36 + count * 2, true)
  text(8, "WAVEfmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // plain PCM
  view.setUint16(22, 1, true) // one channel
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, "data")
  view.setUint32(40, count * 2, true)
  for (let i = 0; i < count; i++) {
    const t = i / rate
    const note = t < seconds / 2 ? 659.25 : 880 // E5, then A5
    const envelope = Math.exp(-3 * (t % (seconds / 2)))
    view.setInt16(44 + i * 2, Math.round(Math.sin(2 * Math.PI * note * t) * envelope * 9000), true)
  }
  return bytes
}

export const sampleName = (original: string, label: string, extension: string) =>
  `Sample - ${original.replace(/\.[^.]+$/, "") || "file"} (${label}).${extension}`
