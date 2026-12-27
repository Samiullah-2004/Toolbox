/**
 * Face art for the paper layers: pure SVG strings made of shapes only. No <text>, no ids, no user input,
 * and no Math.random: every face is drawn from a fixed seed, so the server, the client and the WebGL
 * textures all draw the same picture.
 *
 * Each face is drawn in a box 300 units wide and as tall as the sheet's aspect needs (a page is
 * 300 × 424). Greeked text is 3 units tall with round ends (radius 1.5), like the type on a printed page.
 */
import type { FaceId } from "./specs"
import { QR_MATRIX, QR_SIZE } from "./specs"

export type FaceVariant = "paper-light" | "paper-dark"

const PAPER: Record<FaceVariant, string> = { "paper-light": "#FCFCFA", "paper-dark": "#F3F1EA" }

// Marks (the same on both papers)
const TEXT = "#C9C6BC"
const HEAD = "#9C998F"
const RULE = "#B9B6AC"
const INK = "#3A3936"
const WELL = "#E9E6DE"
const SCAN = "#D9D3C4"
const SEAL = "#8C8371"
const BLUE_INK = "#2A4DA8"
const BOARD = "#2F4A43"
const CHALK = "#DDE5DC"
const FIGURE = "#5A6B7A"
const WALL = "#C9D3DC"
const NOISE = "#9E9B92"
const QR_INK = "#141413"

export const FACE_WIDTH = 300

/** The face's own height in face units for a sheet of the given width and height (any unit). */
export function faceHeight(w: number, h: number) {
  return round((FACE_WIDTH * h) / w)
}

function round(n: number) {
  return Math.round(n * 100) / 100
}

/** Small deterministic random numbers (mulberry32). */
function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

interface Pen {
  vh: number
  rnd: () => number
  /** fine detail (words, speckle); off for the small drawings */
  fine: boolean
}

/** Round-ended bars as one path: [x, y, length] each. */
function bars(list: readonly (readonly [number, number, number])[], color: string, weight = 3, opacity?: number) {
  if (list.length === 0) return ""
  let d = ""
  for (const [x, y, len] of list) d += `M${round(x)} ${round(y)}h${round(Math.max(len, 0.01))}`
  return `<path d="${d}" stroke="${color}" stroke-width="${weight}" stroke-linecap="round" fill="none"${opacity === undefined ? "" : ` opacity="${opacity}"`}/>`
}

function rect(x: number, y: number, w: number, h: number, attrs: string) {
  return `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" ${attrs}/>`
}

function line(x1: number, y1: number, x2: number, y2: number, attrs: string) {
  return `<path d="M${round(x1)} ${round(y1)}L${round(x2)} ${round(y2)}" ${attrs}/>`
}

/**
 * A paragraph of greeked text: words separated by small gaps, a ragged right edge and a shorter last line.
 * Returns the bars and the y below the paragraph.
 */
function paragraph(
  pen: Pen,
  x: number,
  y: number,
  measure: number,
  lines: number,
  pitch = 8,
  opts: { indent?: number; last?: number; align?: "left" | "center" } = {},
): { list: [number, number, number][]; y: number } {
  const list: [number, number, number][] = []
  for (let i = 0; i < lines; i++) {
    const isLast = i === lines - 1
    const fullness = isLast ? (opts.last ?? 0.3 + pen.rnd() * 0.4) : 0.9 + pen.rnd() * 0.1
    const indent = i === 0 ? (opts.indent ?? 0) : 0
    const len = (measure - indent) * fullness
    const start = opts.align === "center" ? x + (measure - len) / 2 : x + indent
    const ly = y + i * pitch
    if (!pen.fine) {
      list.push([start + 1.5, ly, len - 3])
      continue
    }
    let cx = start + 1.5
    const end = start + len - 1.5
    while (cx < end - 2) {
      const word = 4 + Math.floor(Math.pow(pen.rnd(), 1.4) * 22)
      const w = Math.min(word, end - cx)
      if (w < 2) break
      list.push([cx, ly, w])
      cx += w + 4.5
    }
  }
  return { list, y: y + lines * pitch }
}

/** Speckle as one path of tiny squares. */
function speckle(pen: Pen, count: number, x: number, y: number, w: number, h: number, color: string, opacity: number, size = 1.1, spreadY?: (r: number) => number) {
  let d = ""
  for (let i = 0; i < count; i++) {
    const px = x + pen.rnd() * w
    const py = spreadY ? y + spreadY(pen.rnd()) * h : y + pen.rnd() * h
    const s = size * (0.5 + pen.rnd())
    d += `M${round(px)} ${round(py)}h${round(s)}v${round(s)}h${round(-s)}z`
  }
  return `<path d="${d}" fill="${color}" opacity="${opacity}"/>`
}

/* ---------- The faces ---------- */

function letter(pen: Pen) {
  const m = 30
  const right = FACE_WIDTH - m
  const head: [number, number, number][] = []
  const text: [number, number, number][] = []
  // sender, top right
  head.push([right - 78, 36, 78])
  for (const [len, y] of [[86, 45], [64, 53], [72, 61]] as const) text.push([right - len, y, len])
  // date and recipient
  text.push([right - 46, 80, 46])
  for (const [len, y] of [[70, 80], [92, 88], [58, 96]] as const) text.push([m + 1.5, y, len])
  // subject and salutation
  head.push([m + 1.5, 116, 132])
  text.push([m + 1.5, 132, 46])
  let y = 148
  for (const lines of [6, 5, 7, 3]) {
    const p = paragraph(pen, m, y, FACE_WIDTH - 2 * m, lines)
    text.push(...p.list)
    y = p.y + 8
  }
  // sign-off, signature and name
  text.push([m + 1.5, y + 4, 56])
  const sig = `<path d="M${m + 4} ${y + 30}c5-14 11-19 13-9s-6 13-3 3 10-11 10-1 5-8 10-8 2 9 7 6 11-11 16-5-1 8 5 5 16-8 26-9" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".72"/>`
  head.push([m + 1.5, y + 44, 64])
  return bars(text, TEXT) + bars(head, HEAD) + sig
}

function cv(pen: Pen) {
  const m = 30
  const head: [number, number, number][] = []
  const text: [number, number, number][] = []
  const dark: [number, number, number][] = []
  let out = ""
  // name, role and contact line
  out += bars([[m + 3.5, 40, 124]], "#8E8B81", 7)
  head.push([m + 1.5, 56, 84])
  for (const [x, len] of [[m + 1.5, 44], [m + 56, 52], [m + 118, 38]] as const) text.push([x, 68, len])
  // photo, top right
  out += rect(222, 26, 48, 56, `fill="${WELL}"`)
  out += `<circle cx="246" cy="47" r="9" fill="#D3CFC5"/><path d="M228 82c2-13 10-19 18-19s16 6 18 19z" fill="#D3CFC5"/>`
  out += line(m, 92, FACE_WIDTH - m, 92, `stroke="${RULE}" stroke-width=".8"`)
  // sidebar
  let y = 110
  for (const items of [4, 5, 3]) {
    head.push([m + 1.5, y, 40])
    y += 12
    for (let i = 0; i < items; i++) {
      text.push([m + 1.5, y, 30 + pen.rnd() * 34])
      y += 8
    }
    y += 14
  }
  out += line(106, 104, 106, 394, `stroke="${WELL}" stroke-width="1"`)
  // main column: sections with entries and bullets
  const mx = 118
  const mw = FACE_WIDTH - m - mx
  y = 110
  for (const entries of [2, 2, 1]) {
    head.push([mx + 1.5, y, 52])
    y += 14
    for (let e = 0; e < entries; e++) {
      dark.push([mx + 1.5, y, 70 + pen.rnd() * 30])
      text.push([FACE_WIDTH - m - 30, y, 28.5])
      y += 10
      const bullets = 2 + Math.floor(pen.rnd() * 2)
      for (let b = 0; b < bullets; b++) {
        out += rect(mx, y - 1, 2.2, 2.2, `fill="${HEAD}"`)
        const p = paragraph(pen, mx + 7, y, mw - 7, 1 + Math.floor(pen.rnd() * 2), 7.5)
        text.push(...p.list)
        y = p.y + 1.5
      }
      y += 8
    }
    y += 6
  }
  return out + bars(text, TEXT) + bars(dark, HEAD, 3.4) + bars(head, "#8E8B81", 3.6)
}

function table(pen: Pen) {
  const m = 30
  let out = ""
  const head: [number, number, number][] = []
  const text: [number, number, number][] = []
  // crest and institution
  out += `<circle cx="${m + 10}" cy="44" r="10" fill="none" stroke="${RULE}" stroke-width="1.2"/><circle cx="${m + 10}" cy="44" r="5" fill="${WELL}"/>`
  out += bars([[m + 30, 40, 128]], "#8E8B81", 5)
  text.push([m + 30, 53, 92])
  // student details
  for (const [y, a, b] of [[76, 30, 82], [86, 26, 64]] as const) {
    head.push([m + 1.5, y, a])
    text.push([m + 42, y, b])
    head.push([170, y, 24])
    text.push([202, y, 52])
  }
  // the table
  const top = 104
  const rowH = 12.5
  const rows = 17
  const cols = [m, 70, 196, 232, FACE_WIDTH - m]
  out += rect(m, top, FACE_WIDTH - 2 * m, rowH, `fill="${WELL}"`)
  let rules = ""
  for (let r = 0; r <= rows; r++) rules += `M${m} ${round(top + r * rowH)}H${FACE_WIDTH - m}`
  out += `<path d="${rules}" stroke="${RULE}" stroke-width=".6" fill="none"/>`
  let vrules = ""
  for (const x of cols) vrules += `M${x} ${top}V${round(top + rows * rowH)}`
  out += `<path d="${vrules}" stroke="${RULE}" stroke-width=".5" fill="none" opacity=".7"/>`
  for (let c = 0; c < 4; c++) head.push([cols[c] + 5, top + rowH / 2, c === 1 ? 46 : 18])
  for (let r = 1; r < rows; r++) {
    const y = top + r * rowH + rowH / 2
    text.push([cols[0] + 5, y, 24])
    text.push([cols[1] + 5, y, 40 + pen.rnd() * 70])
    text.push([cols[2] + 12, y, 8])
    head.push([cols[3] + 12, y, 10 + Math.floor(pen.rnd() * 2) * 4])
  }
  // totals and stamp
  const by = top + rows * rowH + 18
  out += rect(196, by - 8, FACE_WIDTH - m - 196, 22, `fill="none" stroke="${RULE}" stroke-width=".8"`)
  head.push([202, by + 3, 26])
  out += bars([[236, by + 3, 26]], "#8E8B81", 4)
  text.push([m + 1.5, by, 96])
  text.push([m + 1.5, by + 9, 70])
  out += line(m, by + 34, m + 90, by + 34, `stroke="${RULE}" stroke-width=".8"`)
  text.push([m + 1.5, by + 43, 54])
  return out + bars(text, TEXT) + bars(head, HEAD)
}

function scan(pen: Pen) {
  const vh = pen.vh
  const cx = FACE_WIDTH / 2
  let out = rect(0, 0, FACE_WIDTH, vh, `fill="${SCAN}"`)
  // the scanner bed's soft shadow along two edges
  out += rect(0, 0, 7, vh, `fill="#000" opacity=".045"`) + rect(0, 0, FACE_WIDTH, 5, `fill="#000" opacity=".035"`)
  let g = ""
  // double frame and corner marks
  g += rect(22, 26, FACE_WIDTH - 44, vh - 52, `fill="none" stroke="${SEAL}" stroke-width="2.2" opacity=".75"`)
  g += rect(29, 33, FACE_WIDTH - 58, vh - 66, `fill="none" stroke="${SEAL}" stroke-width=".8" opacity=".6"`)
  for (const [x, y] of [[29, 33], [FACE_WIDTH - 29, 33], [29, vh - 33], [FACE_WIDTH - 29, vh - 33]] as const) {
    g += `<path d="M${x} ${y - 6}l6 6-6 6-6-6z" fill="${SEAL}" opacity=".6"/>`
  }
  // title, line and name
  g += bars([[cx - 74, 86, 148]], "#7A715E", 9)
  g += bars([[cx - 44, 106, 88]], "#958C78", 3.6)
  g += bars([[cx - 52, 138, 104]], "#A49B87", 3)
  g += bars([[cx - 66, 164, 132]], "#6C6452", 6.5)
  g += line(cx - 84, 175, cx + 84, 175, `stroke="${SEAL}" stroke-width=".8" opacity=".7"`)
  const body = paragraph(pen, 52, 196, FACE_WIDTH - 104, 4, 10, { align: "center", last: 0.55 })
  g += bars(body.list, "#ADA48F", 3)
  // seal with ribbons
  const sx = 92
  const sy = vh - 98
  let star = ""
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    const r = i % 2 === 0 ? 25 : 21
    star += `${i === 0 ? "M" : "L"}${round(sx + Math.cos(a) * r)} ${round(sy + Math.sin(a) * r)}`
  }
  g += `<path d="M${sx - 12} ${sy + 16}l-8 30 9-5 6 8 6-28zM${sx + 12} ${sy + 16}l8 30-9-5-6 8-6-28z" fill="${SEAL}" opacity=".55"/>`
  g += `<path d="${star}z" fill="${SEAL}" opacity=".62"/>`
  g += `<circle cx="${sx}" cy="${sy}" r="16" fill="none" stroke="${SCAN}" stroke-width="1.2" opacity=".9"/><circle cx="${sx}" cy="${sy}" r="11" fill="none" stroke="${SCAN}" stroke-width=".7" opacity=".8"/>`
  // two signatures
  for (const x of [170, 218]) {
    g += line(x - 20, vh - 82, x + 24, vh - 82, `stroke="${SEAL}" stroke-width=".8"`)
    g += bars([[x - 16, vh - 72, 34]], "#A49B87", 2.6)
  }
  g += `<path d="M154 ${vh - 88}c4-10 9-13 10-6s-4 9-2 2 7-8 8 0 4-6 9-5 6 4 12 0" stroke="#4F4A3E" stroke-width="1.4" stroke-linecap="round" fill="none" opacity=".8"/>`
  g += `<path d="M203 ${vh - 87}c6-12 12-9 9-2s-6 6 0 0 8-9 11-3 2 4 7 1 7-5 10-2" stroke="#4F4A3E" stroke-width="1.4" stroke-linecap="round" fill="none" opacity=".8"/>`
  out += `<g transform="rotate(1.2 ${cx} ${round(vh / 2)})">${g}</g>`
  // a fold across the middle
  out += line(0, round(vh * 0.5), FACE_WIDTH, round(vh * 0.5 + 2), `stroke="#FFF" stroke-width="1" opacity=".28"`)
  out += line(0, round(vh * 0.5 + 1.2), FACE_WIDTH, round(vh * 0.5 + 3.2), `stroke="#000" stroke-width=".7" opacity=".06"`)
  if (pen.fine) {
    out += speckle(pen, 170, 4, 4, FACE_WIDTH - 8, vh - 8, "#6E6656", 0.38, 1.1)
    out += speckle(pen, 40, 4, 4, FACE_WIDTH - 8, vh - 8, "#F4F0E6", 0.6, 1.3)
  }
  return out
}

function signature(pen: Pen) {
  const m = 30
  const head: [number, number, number][] = [[m + 1.5, 40, 112]]
  const text: [number, number, number][] = []
  let y = 60
  for (const lines of [5, 6, 4]) {
    const p = paragraph(pen, m, y, FACE_WIDTH - 2 * m, lines)
    text.push(...p.list)
    y = p.y + 9
  }
  const ly = y + 54
  let out = ""
  // two signature blocks
  out += line(m, ly, m + 112, ly, `stroke="${RULE}" stroke-width=".9"`)
  out += line(170, ly, FACE_WIDTH - m, ly, `stroke="${RULE}" stroke-width=".9"`)
  head.push([m + 1.5, ly + 12, 72], [171.5, ly + 12, 46])
  text.push([m + 1.5, ly + 21, 44], [171.5, ly + 21, 58])
  out += `<path d="M${m + 6} ${ly - 8}c3-16 9-30 15-28s-1 24-5 31c-3 5 1-12 8-16s5 10 3 12 6-12 11-12 1 11 5 9 7-10 11-9-1 9 4 7 12-9 20-10 17 1 24-3" stroke="${BLUE_INK}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
  out += `<path d="M${m + 18} ${ly - 2}c22-3 50-5 80-9" stroke="${BLUE_INK}" stroke-width="1.3" stroke-linecap="round" fill="none" opacity=".85"/>`
  // the date, written in the same ink
  out += `<path d="M178 ${ly - 9}l3-9m5 9c2-6 5-9 6-6s-4 6-1 6m6 0l4-9m4 9c3-4 6-8 8-6" stroke="${BLUE_INK}" stroke-width="1.4" stroke-linecap="round" fill="none" opacity=".9"/>`
  return bars(text, TEXT) + bars(head, HEAD) + out
}

function videoFrame(pen: Pen) {
  const vh = pen.vh
  let out = rect(0, 0, FACE_WIDTH, vh, `fill="${BOARD}"`)
  // chalk dust and an eraser smear
  out += `<ellipse cx="96" cy="52" rx="70" ry="18" fill="${CHALK}" opacity=".045"/><ellipse cx="230" cy="118" rx="64" ry="22" fill="${CHALK}" opacity=".035"/>`
  out += rect(0, 0, FACE_WIDTH, 5, `fill="#22362F"`) + rect(0, vh - 12, FACE_WIDTH, 12, `fill="#26392F"`)
  out += rect(0, vh - 12, FACE_WIDTH, 2, `fill="#3C5249"`)
  out += rect(62, vh - 15, 12, 3, `fill="${CHALK}" opacity=".9"`) + rect(80, vh - 14.5, 7, 2.5, `fill="#E8D9A8" opacity=".8"`)
  // a binary tree in chalk
  const nodes: [number, number][] = [[150, 34], [96, 76], [204, 76], [66, 118], [126, 118], [178, 118], [232, 118]]
  const edges = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]]
  const r = 9.5
  let d = ""
  for (const [a, b] of edges) {
    const [x1, y1] = nodes[a]
    const [x2, y2] = nodes[b]
    const len = Math.hypot(x2 - x1, y2 - y1)
    const ux = (x2 - x1) / len
    const uy = (y2 - y1) / len
    d += `M${round(x1 + ux * (r + 1.5))} ${round(y1 + uy * (r + 1.5))}L${round(x2 - ux * (r + 1.5))} ${round(y2 - uy * (r + 1.5))}`
  }
  out += `<path d="${d}" stroke="${CHALK}" stroke-width="1.5" stroke-linecap="round" opacity=".9"/>`
  for (const [x, y] of nodes) out += `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${CHALK}" stroke-width="1.5" opacity=".95"/>`
  // the digits inside the nodes, as chalk strokes
  let marks = ""
  for (const [x, y] of nodes) marks += `M${x - 2.5} ${y - 3.5}l2.5-1.5v8M${x - 2.5} ${y + 3}h5`
  out += `<path d="${marks}" stroke="${CHALK}" stroke-width="1.1" stroke-linecap="round" fill="none" opacity=".8"/>`
  // a heading and an array drawn on the board
  out += bars([[16, 20, 34], [16, 30, 22]], CHALK, 2.2, 0.78)
  let cells = ""
  for (let i = 0; i < 5; i++) cells += `M${238 + i * 9} 22h9v10h-9z`
  out += `<path d="${cells}" stroke="${CHALK}" stroke-width="1" fill="none" opacity=".7"/>`
  if (pen.fine) out += speckle(pen, 40, 2, 6, FACE_WIDTH - 4, vh - 20, CHALK, 0.12, 1)
  return out
}

/** Speech-like waveform: bursts of syllables, symmetric about the centre line. */
function waveform(pen: Pen, opts: { pitch: number; weight: number; gain: number; tag?: boolean }) {
  const vh = pen.vh
  const mid = vh / 2
  let out = line(14, mid, FACE_WIDTH - 14, mid, `stroke="${TEXT}" stroke-width=".7"`)
  const start = opts.tag ? 40 : 18
  const end = FACE_WIDTH - 18
  const bumps: [number, number, number][] = []
  for (let i = 0; i < 9; i++) bumps.push([start + pen.rnd() * (end - start), 8 + pen.rnd() * 22, 0.45 + pen.rnd() * 0.55])
  let d = ""
  for (let x = start; x <= end; x += opts.pitch) {
    let env = 0.08
    for (const [c, w, a] of bumps) env += a * Math.exp(-((x - c) ** 2) / (2 * w * w))
    const amp = Math.min(1, env) * (0.35 + 0.65 * pen.rnd()) * (vh * 0.38) * opts.gain
    const half = Math.max(0.8, amp)
    d += `M${round(x)} ${round(mid - half)}V${round(mid + half)}`
  }
  out += `<path d="${d}" stroke="${INK}" stroke-width="${opts.weight}" stroke-linecap="round" fill="none"/>`
  if (opts.tag) out += rect(14, mid - 7, 14, 14, `rx="2" fill="none" stroke="${HEAD}" stroke-width="1.2"`) + bars([[18.5, mid, 5]], HEAD, 2.2)
  return out
}

function noise(pen: Pen) {
  const vh = pen.vh
  let out = line(14, vh / 2, FACE_WIDTH - 14, vh / 2, `stroke="${TEXT}" stroke-width=".7"`)
  // a band of hiss: dense near the centre line, thinning out
  out += speckle(pen, pen.fine ? 520 : 220, 16, vh * 0.22, FACE_WIDTH - 32, vh * 0.56, NOISE, 0.85, pen.fine ? 1.3 : 2, (r) => {
    const g = (r + pen.rnd() + pen.rnd()) / 3
    return g
  })
  return out
}

function captions(pen: Pen) {
  const vh = pen.vh
  const w = 190
  const x = (FACE_WIDTH - w) / 2
  return rect(x, vh * 0.56, w, 30, `rx="2" fill="${INK}"`) + bars([[x + 22, vh * 0.56 + 10, 146], [x + 42, vh * 0.56 + 20, 106]], "#F3F1EA", 3)
}

function keyValues(rows: readonly (readonly [number, number, number])[], x: number, keyW: number) {
  const keys: [number, number, number][] = []
  const values: [number, number, number][] = []
  for (const [y, k, v] of rows) {
    keys.push([x + 1.5, y, k])
    values.push([x + keyW, y, v])
  }
  return bars(keys, HEAD) + bars(values, TEXT, 3.4)
}

function facts(pen: Pen) {
  const vh = pen.vh
  let out = ""
  const colW = (FACE_WIDTH - 36) / 3
  for (let c = 0; c < 3; c++) {
    const x = 18 + c * colW
    if (c > 0) out += line(x - 6, vh * 0.26, x - 6, vh * 0.74, `stroke="${RULE}" stroke-width=".7"`)
    out += bars([[x + 6, vh * 0.38, 26 + c * 4]], HEAD, 3)
    out += bars([[x + 6, vh * 0.6, 44 + ((c * 13) % 20)]], INK, 4.4, 0.72)
  }
  void pen
  return out
}

function tags(pen: Pen) {
  const vh = pen.vh
  const s = vh * 0.64
  const y = (vh - s) / 2
  let out = rect(20, y, s, s, `fill="${WELL}"`)
  out += `<circle cx="${round(20 + s / 2)}" cy="${round(vh / 2)}" r="${round(s * 0.32)}" fill="none" stroke="${TEXT}" stroke-width="2"/><circle cx="${round(20 + s / 2)}" cy="${round(vh / 2)}" r="${round(s * 0.08)}" fill="${TEXT}"/>`
  const x = 32 + s
  out += bars([[x, vh * 0.32, 118]], "#8E8B81", 4.6)
  out += keyValues([[vh * 0.54, 22, 64], [vh * 0.72, 22, 92]], x - 1.5, 30)
  void pen
  return out
}

function silhouette(x: number, y: number, scale: number, attrs: string) {
  // head and shoulders, drawn about the head's centre
  const s = (n: number) => round(n * scale)
  return `<path d="M${round(x)} ${round(y - s(40))}c${s(21)} 0 ${s(33)} ${s(17)} ${s(33)} ${s(39)}c0 ${s(16)}-${s(7)} ${s(29)}-${s(16)} ${s(36)}c${s(4)} ${s(6)} ${s(6)} ${s(9)} ${s(6)} ${s(14)}c${s(36)} ${s(8)} ${s(62)} ${s(24)} ${s(70)} ${s(62)}H${round(x - s(103))}c${s(8)}-${s(38)} ${s(34)}-${s(54)} ${s(70)}-${s(62)}c0-${s(5)} ${s(2)}-${s(8)} ${s(6)}-${s(14)}c-${s(9)}-${s(7)}-${s(16)}-${s(20)}-${s(16)}-${s(36)}C${round(x - s(33))} ${round(y - s(23))} ${round(x - s(21))} ${round(y - s(40))} ${round(x)} ${round(y - s(40))}z" ${attrs}/>`
}

function person(pen: Pen) {
  const vh = pen.vh
  let out = rect(0, 0, FACE_WIDTH, vh, `fill="${WALL}"`)
  out += `<ellipse cx="150" cy="92" rx="96" ry="78" fill="#D6DEE5" opacity=".7"/>`
  out += rect(0, vh * 0.82, FACE_WIDTH, vh * 0.18, `fill="#BCC8D2" opacity=".55"`)
  out += silhouette(150, 98, 1, `fill="${FIGURE}"`)
  void pen
  return out
}

function background(pen: Pen) {
  const vh = pen.vh
  let out = rect(0, 0, FACE_WIDTH, vh, `fill="${WALL}"`)
  out += `<ellipse cx="150" cy="92" rx="96" ry="78" fill="#D6DEE5" opacity=".7"/>`
  out += rect(0, vh * 0.82, FACE_WIDTH, vh * 0.18, `fill="#BCC8D2" opacity=".55"`)
  // a door frame and a picture on the wall
  out += rect(18, 0, 16, vh * 0.82, `fill="#BAC6D0"`) + rect(34, 0, 3, vh * 0.82, `fill="#AEBBC6"`)
  out += rect(222, 30, 52, 40, `fill="#B8C4CE" stroke="#9FAEBB" stroke-width="3"`)
  // where the person was
  out += silhouette(150, 98, 1, `fill="#D9E1E7" stroke="#8FA0AE" stroke-width="1.2" stroke-dasharray="5 3"`)
  void pen
  return out
}

function exif(pen: Pen) {
  const vh = pen.vh
  let out = ""
  // a camera
  const cy = vh / 2
  out += rect(18, cy - 13, 34, 24, `rx="3" fill="none" stroke="${HEAD}" stroke-width="1.6"`)
  out += rect(26, cy - 17, 10, 4, `rx="1" fill="${HEAD}"`)
  out += `<circle cx="35" cy="${round(cy - 1)}" r="7" fill="none" stroke="${HEAD}" stroke-width="1.6"/>`
  out += keyValues([[vh * 0.3, 26, 72], [vh * 0.5, 18, 54], [vh * 0.7, 30, 80]], 66, 34)
  // a map pin for the place
  const px = 262
  out += `<path d="M${px} ${round(cy + 16)}c-7-9-11-15-11-21a11 11 0 0 1 22 0c0 6-4 12-11 21z" fill="none" stroke="${HEAD}" stroke-width="1.6"/><circle cx="${px}" cy="${round(cy - 5)}" r="3.6" fill="${HEAD}"/>`
  void pen
  return out
}

function transcript(pen: Pen) {
  const m = 30
  const head: [number, number, number][] = []
  const text: [number, number, number][] = []
  const times: [number, number, number][] = []
  let y = 40
  head.push([m + 1.5, y, 96])
  y += 22
  while (y < pen.vh - 60) {
    times.push([m + 1.5, y, 16])
    head.push([m + 26, y, 14])
    const p = paragraph(pen, m + 46, y, FACE_WIDTH - m - (m + 46), 2 + Math.floor(pen.rnd() * 3), 8)
    text.push(...p.list)
    y = p.y + 9
  }
  return bars(times, RULE, 2.4) + bars(text, TEXT) + bars(head, HEAD)
}

function timings(pen: Pen) {
  const vh = pen.vh
  let out = ""
  const base = vh * 0.7
  let ticks = ""
  for (let x = 18; x <= FACE_WIDTH - 18; x += 9) ticks += `M${x} ${round(base)}v${(x - 18) % 45 === 0 ? 6 : 3}`
  out += line(18, base, FACE_WIDTH - 18, base, `stroke="${RULE}" stroke-width=".8"`) + `<path d="${ticks}" stroke="${RULE}" stroke-width=".8"/>`
  out += rect(54, base - 9, 80, 6, `fill="${TEXT}"`) + rect(164, base - 9, 90, 6, `fill="${TEXT}"`)
  // two timecodes joined by a small chevron
  const code = (x: number) => {
    const list: [number, number, number][] = []
    let cx = x
    for (const w of [6, 6, 6, 11]) {
      list.push([cx, vh * 0.34, w])
      cx += w + 6
    }
    return list
  }
  out += bars([...code(40), ...code(170)], INK, 3.2, 0.78)
  out += `<path d="M${round(FACE_WIDTH / 2 - 10)} ${round(vh * 0.34)}h16m-4-4 4 4-4 4" stroke="${HEAD}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
  void pen
  return out
}

function link(pen: Pen) {
  const vh = pen.vh
  const cy = vh / 2
  let out = `<g transform="rotate(-45 46 ${round(cy)})" fill="none" stroke="${INK}" stroke-width="3.2">${rect(26, cy - 7, 26, 14, `rx="7"`)}${rect(40, cy - 7, 26, 14, `rx="7"`)}</g>`
  out += rect(84, cy - 15, FACE_WIDTH - 84 - 18, 30, `rx="4" fill="none" stroke="${RULE}" stroke-width="1"`)
  out += bars([[96, cy, 128]], HEAD, 4)
  void pen
  return out
}

function qrModules(x0: number, y0: number, size: number, color: string) {
  const m = size / QR_SIZE
  let d = ""
  for (let r = 0; r < QR_SIZE; r++) {
    let c = 0
    while (c < QR_SIZE) {
      if (QR_MATRIX[r * QR_SIZE + c] !== "1") {
        c++
        continue
      }
      let run = 1
      while (c + run < QR_SIZE && QR_MATRIX[r * QR_SIZE + c + run] === "1") run++
      // a hair of overlap so neighbouring rows never show a seam
      d += `M${round(x0 + c * m)} ${round(y0 + r * m)}h${round(run * m)}v${round(m + 0.15)}h${round(-run * m)}z`
      c += run
    }
  }
  return `<path d="${d}" fill="${color}"/>`
}

function qr(pen: Pen) {
  // a 4-module quiet zone on every side: 33 modules across
  const size = (FACE_WIDTH * QR_SIZE) / (QR_SIZE + 8)
  const inset = (FACE_WIDTH - size) / 2
  void pen
  return qrModules(inset, inset + (pen.vh - FACE_WIDTH) / 2, size, QR_INK)
}

function quietZone(pen: Pen) {
  const size = (FACE_WIDTH * QR_SIZE) / (QR_SIZE + 8)
  const inset = (FACE_WIDTH - size) / 2
  const top = inset + (pen.vh - FACE_WIDTH) / 2
  let out = rect(inset, top, size, size, `fill="${WELL}"`)
  let corners = ""
  const l = 14
  for (const [x, y, dx, dy] of [
    [inset, top, 1, 1],
    [inset + size, top, -1, 1],
    [inset, top + size, 1, -1],
    [inset + size, top + size, -1, -1],
  ] as const) {
    corners += `M${round(x + dx * l)} ${round(y)}H${round(x)}V${round(y + dy * l)}`
  }
  out += `<path d="${corners}" stroke="${HEAD}" stroke-width="2" fill="none"/>`
  return out
}

function browser(pen: Pen, paper: string) {
  const vh = pen.vh
  let out = rect(0, 0, FACE_WIDTH, 20, `fill="${WELL}"`) + line(0, 20, FACE_WIDTH, 20, `stroke="${RULE}" stroke-width=".7"`)
  out += `<circle cx="12" cy="10" r="2.6" fill="${TEXT}"/><circle cx="21" cy="10" r="2.6" fill="${TEXT}"/><circle cx="30" cy="10" r="2.6" fill="${TEXT}"/>`
  out += rect(46, 5, 190, 10, `rx="5" fill="${paper}"`) + bars([[54, 10, 64]], TEXT, 2.4)
  // the page inside: a heading, a picture and text, then three cards
  out += bars([[22, 38, 110]], HEAD, 5.5)
  const text = paragraph(pen, 20, 52, 120, 4, 8, { last: 0.6 })
  out += bars(text.list, TEXT)
  out += rect(164, 30, 116, 58, `fill="${WELL}"`)
  out += `<path d="M164 88l30-26 22 18 16-12 48 20z" fill="#DCD8CE"/>`
  const cardY = 102
  const cardW = (FACE_WIDTH - 40 - 16) / 3
  for (let i = 0; i < 3; i++) {
    const x = 20 + i * (cardW + 8)
    out += rect(x, cardY, cardW, Math.max(24, vh - cardY - 14), `fill="none" stroke="${RULE}" stroke-width=".8"`)
    out += bars([[x + 7, cardY + 10, cardW * 0.55], [x + 7, cardY + 19, cardW * 0.75]], TEXT, 2.6)
  }
  return out
}

function server(pen: Pen) {
  const vh = pen.vh
  const x = 44
  const w = FACE_WIDTH - 2 * x
  const top = 34
  const units = 8
  const gap = 5
  const uh = (vh - 2 * top - gap * (units - 1)) / units
  let out = rect(x - 8, top - 8, w + 16, vh - 2 * top + 16, `fill="${WELL}" stroke="${RULE}" stroke-width="1"`)
  let vents = ""
  let leds = ""
  let bays = ""
  for (let i = 0; i < units; i++) {
    const y = top + i * (uh + gap)
    out += rect(x, y, w, uh, `fill="#F7F6F1" stroke="${RULE}" stroke-width=".8"`)
    for (let v = 0; v < 9; v++) vents += `M${round(x + 12 + v * 5)} ${round(y + uh * 0.3)}V${round(y + uh * 0.7)}`
    leds += `M${round(x + w - 16)} ${round(y + uh / 2)}h.01M${round(x + w - 26)} ${round(y + uh / 2)}h.01`
    for (let b = 0; b < 4; b++) bays += `M${round(x + 70 + b * 26)} ${round(y + uh * 0.28)}h20v${round(uh * 0.44)}h-20z`
  }
  out += `<path d="${vents}" stroke="${TEXT}" stroke-width="1.6" stroke-linecap="round"/>`
  out += `<path d="${bays}" fill="none" stroke="${TEXT}" stroke-width=".9"/>`
  out += `<path d="${leds}" stroke="${HEAD}" stroke-width="4" stroke-linecap="round"/>`
  void pen
  return out
}

function pageGeneric(pen: Pen) {
  const m = 30
  const head: [number, number, number][] = [[m + 1.5, 42, 120]]
  const text: [number, number, number][] = []
  let y = 62
  for (const lines of [5, 7, 4, 6, 5]) {
    if (y > pen.vh - 50) break
    const p = paragraph(pen, m, y, FACE_WIDTH - 2 * m, Math.min(lines, Math.floor((pen.vh - 40 - y) / 8)))
    text.push(...p.list)
    y = p.y + 10
  }
  return bars(text, TEXT) + bars(head, HEAD, 4.5)
}

/** The extension block's box on a file-type face, in face units (the file name is HTML text over it). */
export function fileTypeBlock(vh: number) {
  return { x: 28, y: round(vh * 0.6), w: FACE_WIDTH - 56, h: 58 }
}

function fileType(pen: Pen, paper: string) {
  const vh = pen.vh
  const fold = 46
  let out = `<path d="M${FACE_WIDTH - fold} 0H${FACE_WIDTH}V${fold}z" fill="${WELL}"/><path d="M${FACE_WIDTH - fold} 0V${fold}H${FACE_WIDTH}" fill="${paper}" stroke="${RULE}" stroke-width="1"/>`
  out += bars(paragraph(pen, 28, 46, 170, 3, 9, { last: 0.5 }).list, TEXT)
  const b = fileTypeBlock(vh)
  out += rect(b.x, b.y, b.w, b.h, `fill="${INK}"`)
  return out
}

function art(id: FaceId, pen: Pen, paper: string): string {
  switch (id) {
    case "letter":
      return letter(pen)
    case "cv":
      return cv(pen)
    case "table":
      return table(pen)
    case "scan":
      return scan(pen)
    case "signature":
      return signature(pen)
    case "video-frame":
      return videoFrame(pen)
    case "waveform":
      return waveform(pen, { pitch: 4, weight: 2, gain: 1 })
    case "channel":
      return waveform(pen, { pitch: 4, weight: 2, gain: 0.9, tag: true })
    case "voice":
      return waveform(pen, { pitch: 3.2, weight: 1.8, gain: 1.1 })
    case "captions":
      return captions(pen)
    case "facts":
      return facts(pen)
    case "noise":
      return noise(pen)
    case "tags":
      return tags(pen)
    case "person":
      return person(pen)
    case "background":
      return background(pen)
    case "exif":
      return exif(pen)
    case "transcript":
      return transcript(pen)
    case "timings":
      return timings(pen)
    case "link":
      return link(pen)
    case "qr":
      return qr(pen)
    case "quiet-zone":
      return quietZone(pen)
    case "browser":
      return browser(pen, paper)
    case "server":
      return server(pen)
    case "page-generic":
      return pageGeneric(pen)
    case "file-type":
      return fileType(pen, paper)
  }
}

/**
 * The shapes of one face without the paper behind them, for the CSS slabs (the slab paints its own
 * paper from the theme's --paper token). Faces with their own ground (scan, board, wall) cover it.
 * `seed` varies the greeking between sheets that share a face; `fine` drops words and speckle for
 * small drawings.
 */
export function faceMarkup(id: FaceId, vh: number, opts: { seed?: number; fine?: boolean; variant?: FaceVariant } = {}): string {
  const pen: Pen = { vh, rnd: seeded(hash(id) ^ (opts.seed ?? 0)), fine: opts.fine ?? true }
  return art(id, pen, PAPER[opts.variant ?? "paper-light"])
}

/**
 * One face as a complete SVG document of `w` × `h` pixels (for WebGL textures and posters): the paper,
 * then the face's shapes. The art is drawn in a box 300 units wide, so it keeps its proportions at any
 * size; give w and h in the sheet's own aspect.
 */
export function faceSvg(id: FaceId, variant: FaceVariant, w: number, h: number): string {
  const vh = faceHeight(w, h)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${round(w)}" height="${round(h)}" viewBox="0 0 ${FACE_WIDTH} ${vh}" preserveAspectRatio="none"><rect width="${FACE_WIDTH}" height="${vh}" fill="${PAPER[variant]}"/>${faceMarkup(id, vh, { variant })}</svg>`
}

/**
 * The dash-double-dot outline of a phantom sheet (rule 4) as an SVG document of `w` × `h` pixels, for
 * the WebGL phantom planes. `stroke` is the line colour; the line is `weight` pixels wide.
 */
export function phantomSvg(w: number, h: number, stroke: string, weight = 1.5): string {
  const inset = weight / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${round(w)}" height="${round(h)}" viewBox="0 0 ${round(w)} ${round(h)}">${phantomOutline(w, h, inset, stroke, weight)}</svg>`
}

/**
 * A phantom outline drawn in pixel units: four sides in the ISO dash-double-dot pattern, each starting
 * and ending in a long dash at the corners, so the corners always read as closed.
 */
export function phantomOutline(w: number, h: number, inset: number, stroke: string, weight: number) {
  const pattern = [12, 3, 1.5, 3, 1.5, 3]
  const period = pattern.reduce((a, b) => a + b, 0)
  const side = (x1: number, y1: number, x2: number, y2: number) => {
    const len = Math.hypot(x2 - x1, y2 - y1)
    // whole periods plus one closing dash; stretch the pattern a little so both ends are long dashes
    const n = Math.max(1, Math.round((len - pattern[0]) / period))
    const k = len / (n * period + pattern[0])
    const dash = pattern.map((p) => round(p * k)).join(" ")
    return `<path d="M${round(x1)} ${round(y1)}L${round(x2)} ${round(y2)}" stroke-dasharray="${dash}"/>`
  }
  const l = inset
  const t = inset
  const r = w - inset
  const b = h - inset
  return `<g fill="none" stroke="${stroke}" stroke-width="${weight}" stroke-linecap="butt">${side(l, t, r, t)}${side(r, t, r, b)}${side(r, b, l, b)}${side(l, b, l, t)}</g>`
}
