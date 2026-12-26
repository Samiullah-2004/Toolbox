/**
 * The little pictures on the file cards in the landing page's Box: what a file looks like before a
 * tool, and after. Plain SVG (no images to download), drawn on a 160 × 176 paper card.
 * Decoration only: the card's text label says the same thing in words.
 */

const INK = "#0a0b1a"
const LINE = "#d5d8e6"

function Lines({ x = 18, y, rows, width = 124, gap = 9, color = LINE }: { x?: number; y: number; rows: number[]; width?: number; gap?: number; color?: string }) {
  return (
    <>
      {rows.map((w, i) => (
        <rect key={i} x={x} y={y + i * gap} width={width * w} height={4} rx={2} fill={color} />
      ))}
    </>
  )
}

function Tag({ x = 12, y = 12, label, fill }: { x?: number; y?: number; label: string; fill: string }) {
  const w = label.length * 7.4 + 14
  return (
    <g>
      <rect x={x} y={y} width={w} height={18} rx={5} fill={fill} />
      <text x={x + w / 2} y={y + 12.6} textAnchor="middle" fontSize="10" fontWeight="800" fill={INK} style={{ fontFamily: "var(--font-heading)" }}>
        {label}
      </text>
    </g>
  )
}

/* ---- Compress PDF: a heavy page, then the same page, lighter ---- */

export function PdfHeavy() {
  return (
    <svg viewBox="0 0 160 176" aria-hidden="true" className="size-full">
      <Tag label="PDF" fill="var(--fill-pdf)" />
      <rect x="18" y="40" width="124" height="44" rx="5" fill="#8b97ff" />
      {/* the photo is noisy: lots of detail, lots of bytes */}
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={18 + i * 12.4} y="40" width="6" height="44" fill="#6f7cf0" opacity={0.5 + (i % 3) * 0.2} />
      ))}
      <circle cx="120" cy="54" r="7" fill="#ffc727" />
      <Lines y={94} rows={[1, 0.9, 0.95, 0.6]} />
      <rect x="18" y="134" width="58" height="30" rx="5" fill="#2dd4bf" />
      <rect x="84" y="134" width="58" height="30" rx="5" fill="#ff77c0" />
    </svg>
  )
}

export function PdfLight() {
  return (
    <svg viewBox="0 0 160 176" aria-hidden="true" className="size-full">
      <Tag label="PDF" fill="var(--fill-pdf)" />
      <g transform="translate(14 22) scale(0.82)">
        <rect x="18" y="40" width="124" height="44" rx="5" fill="#a9b2ff" />
        <circle cx="120" cy="54" r="7" fill="#ffc727" />
        <Lines y={94} rows={[1, 0.9, 0.95, 0.6]} />
        <rect x="18" y="134" width="58" height="30" rx="5" fill="#7fe3d3" />
        <rect x="84" y="134" width="58" height="30" rx="5" fill="#ffaad6" />
      </g>
      {/* squeeze marks */}
      <path d="M8 88h8m-3-4 3 4-3 4M152 88h-8m3-4-3 4 3 4" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/* ---- Remove background: a photo in a room, then the person on transparency ---- */

function Person({ fill = "#0a0b1a" }: { fill?: string }) {
  return (
    <g>
      <circle cx="80" cy="74" r="24" fill="#f1b48a" />
      <path d="M56 70c0-18 12-28 24-28s26 9 25 30c-6-9-14-14-25-14s-18 4-24 12z" fill={fill} />
      <path d="M36 176c2-36 20-56 44-56s42 20 44 56z" fill="#ff5a4e" />
      <path d="M70 120l10 16 10-16" fill="#f1b48a" />
    </g>
  )
}

export function PhotoRoom() {
  return (
    <svg viewBox="0 0 160 176" aria-hidden="true" className="size-full">
      <rect width="160" height="176" fill="#8bb3d9" />
      <rect x="0" y="120" width="160" height="56" fill="#6b8fb3" />
      <rect x="104" y="22" width="40" height="52" rx="3" fill="#fff" opacity="0.7" />
      <path d="M20 120c4-30 10-44 18-50 2 18-2 34-6 50z" fill="#3f9b57" />
      <path d="M28 120c-2-24 2-40 12-48-2 22 0 34 0 48z" fill="#57b56e" />
      <Person />
      <Tag label="JPG" fill="var(--fill-image)" />
    </svg>
  )
}

export function PhotoCutout() {
  return (
    <svg viewBox="0 0 160 176" aria-hidden="true" className="size-full">
      <defs>
        <pattern id="box-checker" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="#fff" />
          <rect width="8" height="8" fill="#e6e8f0" />
          <rect x="8" y="8" width="8" height="8" fill="#e6e8f0" />
        </pattern>
      </defs>
      <rect width="160" height="176" fill="url(#box-checker)" />
      <Person />
      <Tag label="PNG" fill="var(--fill-image)" />
    </svg>
  )
}

/* ---- Video to GIF and Video to MP3: a film frame, then frames or sound ---- */

export function VideoFrame({ label = "MP4" }: { label?: string }) {
  return (
    <svg viewBox="0 0 160 176" aria-hidden="true" className="size-full">
      <rect width="160" height="176" fill="#141733" />
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i}>
          <rect x={8 + i * 17} y="10" width="9" height="8" rx="2" fill="#2a2e57" />
          <rect x={8 + i * 17} y="158" width="9" height="8" rx="2" fill="#2a2e57" />
        </g>
      ))}
      <rect x="14" y="30" width="132" height="102" rx="6" fill="#8b97ff" />
      <path d="M14 108l34-30 26 22 20-14 52 38v8H14z" fill="#5a66d6" />
      <circle cx="80" cy="81" r="17" fill="#fff" opacity="0.92" />
      <path d="M75 72l13 9-13 9z" fill={INK} />
      <rect x="14" y="142" width="132" height="4" rx="2" fill="#2a2e57" />
      <rect x="14" y="142" width="54" height="4" rx="2" fill="#ffc727" />
      <Tag x={110} y={36} label={label} fill="var(--fill-video)" />
    </svg>
  )
}

export function GifFrames() {
  return (
    <svg viewBox="0 0 160 176" aria-hidden="true" className="size-full">
      <rect width="160" height="176" fill="#f4f5fb" />
      {[0, 1, 2, 3].map((i) => {
        const x = 14 + (i % 2) * 68
        const y = 36 + Math.floor(i / 2) * 64
        return (
          <g key={i}>
            <rect x={x} y={y} width="64" height="58" rx="5" fill="#8b97ff" />
            <path d={`M${x} ${y + 46}l14-14 11 9 9-6 30 17v6h-64z`} fill="#5a66d6" />
            <circle cx={x + 18 + i * 8} cy={y + 18} r="6" fill="#ffc727" />
          </g>
        )
      })}
      <Tag label="GIF" fill="var(--fill-video)" />
    </svg>
  )
}

export function SoundWave() {
  const bars = [0.35, 0.6, 0.9, 0.5, 1, 0.7, 0.4, 0.85, 0.55, 0.95, 0.45, 0.75, 0.3]
  return (
    <svg viewBox="0 0 160 176" aria-hidden="true" className="size-full">
      <rect width="160" height="176" fill="#f4f5fb" />
      {bars.map((h, i) => (
        <rect key={i} x={17 + i * 10} y={92 - h * 36} width="6" height={h * 72} rx="3" fill="#0f9e8c" />
      ))}
      <circle cx="40" cy="146" r="9" fill={INK} />
      <path d="M49 146V122l26-6v24" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="66" cy="140" r="9" fill={INK} />
      <Tag label="MP3" fill="var(--fill-audio)" />
    </svg>
  )
}

/* ---- OCR: a phone photo of a notice, then typed text you can copy ---- */

export function NoticePhoto() {
  return (
    <svg viewBox="0 0 160 176" aria-hidden="true" className="size-full">
      <rect width="160" height="176" fill="#6b6f86" />
      <g transform="rotate(-6 80 88)">
        <rect x="20" y="22" width="120" height="136" rx="3" fill="#e9e4d4" />
        {/* handwriting-like squiggles: a picture of words, not words */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path
            key={i}
            d={`M${128 - (i % 2) * 10} ${44 + i * 18}c-8 -6 -14 6 -22 0s-14 6 -22 0 -14 6 -22 0 -14 6 -${18 + (i % 3) * 6} 0`}
            stroke="#5b5646"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
          />
        ))}
      </g>
      {/* camera corner marks */}
      <path d="M8 24V8h16M136 8h16v16M152 152v16h-16M24 168H8v-16" stroke="#fff" strokeWidth="2.5" fill="none" />
      <Tag x={110} y={146} label="JPG" fill="var(--fill-pdf)" />
    </svg>
  )
}

export function NoticeText() {
  return (
    <svg viewBox="0 0 160 176" aria-hidden="true" className="size-full">
      <rect width="160" height="176" fill="#ffffff" />
      <g style={{ fontFamily: "var(--font-heading)" }} fill={INK} fontWeight="700">
        <text x="18" y="52" fontSize="17">
          EXAMS START
        </text>
        <text x="18" y="76" fontSize="17">
          MONDAY
        </text>
      </g>
      <rect x="18" y="88" width="64" height="3" rx="1.5" fill="var(--fill-pdf)" />
      <text x="18" y="114" fontSize="10.5" fill="#50546e" style={{ fontFamily: "var(--font-sans)" }}>
        Exams start Monday,
      </text>
      <text x="18" y="129" fontSize="10.5" fill="#50546e" style={{ fontFamily: "var(--font-sans)" }}>
        room 12.
      </text>
      <rect x="68" y="120" width="2" height="12" fill={INK} />
      <Tag label="TEXT" fill="var(--fill-pdf)" />
    </svg>
  )
}

/* ---- QR code: a long link, then a code to scan ---- */

export function LinkCard() {
  return (
    <svg viewBox="0 0 160 176" aria-hidden="true" className="size-full">
      <rect width="160" height="176" fill="#f4f5fb" />
      <circle cx="80" cy="58" r="24" fill="var(--fill-utility)" />
      <path d="M72 64l16-12m-20 4a7 7 0 0 1 0-10l3-3a7 7 0 0 1 10 0m6 16a7 7 0 0 1 0 10l-3 3a7 7 0 0 1-10 0" stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <text x="80" y="108" textAnchor="middle" fontSize="10" fill="#50546e" style={{ fontFamily: "var(--font-mono)" }}>
        drive.google.com/
      </text>
      <text x="80" y="122" textAnchor="middle" fontSize="10" fill="#50546e" style={{ fontFamily: "var(--font-mono)" }}>
        file/d/1aB7xQ9...
      </text>
      <Tag label="LINK" fill="var(--fill-utility)" />
    </svg>
  )
}

/** A fixed, made-up QR pattern (the same on every render, so server and browser agree) */
const QR_SIZE = 21
const qrCells: [number, number][] = []
for (let y = 0; y < QR_SIZE; y++) {
  for (let x = 0; x < QR_SIZE; x++) {
    const inFinder = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)
    if (inFinder) continue
    if ((x * 7 + y * 13 + x * y) % 5 < 2) qrCells.push([x, y])
  }
}

function Finder({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x} y={y} width="7" height="7" fill={INK} />
      <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
      <rect x={x + 2} y={y + 2} width="3" height="3" fill={INK} />
    </g>
  )
}

export function QrCode() {
  return (
    <svg viewBox="0 0 160 176" aria-hidden="true" className="size-full">
      <rect width="160" height="176" fill="#ffffff" />
      <g transform="translate(27 36) scale(5)" shapeRendering="crispEdges">
        <Finder x={0} y={0} />
        <Finder x={14} y={0} />
        <Finder x={0} y={14} />
        {qrCells.map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={INK} />
        ))}
      </g>
      <Tag label="QR" fill="var(--fill-utility)" />
    </svg>
  )
}
