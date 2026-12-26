import type { CategoryId } from "@/lib/tools"

/**
 * A small moving picture of what each kind of tool does, drawn in road-black and white on the
 * tile's truck paint. The movement is CSS (see "Category scenes" in globals.css) and runs once each
 * time the tile sets data-play: when it first comes into view, and on hover, focus or press.
 * Decoration only (aria-hidden): the tile's text says what the category is.
 */

const INK = "#0a0b1a"

function PdfScene() {
  // three pages fan out and stack back together: many pages become one file
  return (
    <svg viewBox="0 0 240 140" className="h-full w-full overflow-visible">
      {[0, 1, 2].map((i) => (
        <g key={i} className={`sc-page sc-page-${i}`} style={{ transformOrigin: "120px 130px" }}>
          <rect x="88" y="18" width="64" height="84" rx="6" fill="#fff" stroke={INK} strokeWidth="3" />
          <rect x="98" y="30" width="30" height="5" rx="2.5" fill={INK} />
          {[0, 1, 2, 3].map((r) => (
            <rect key={r} x="98" y={44 + r * 10} width={r === 3 ? 26 : 44} height="4" rx="2" fill={INK} opacity="0.3" />
          ))}
        </g>
      ))}
    </svg>
  )
}

function VideoScene() {
  // a film strip runs past the playhead
  return (
    <svg viewBox="0 0 240 140" className="h-full w-full">
      <defs>
        <clipPath id="sc-video-clip">
          <rect x="10" y="26" width="220" height="88" rx="10" />
        </clipPath>
      </defs>
      <rect x="10" y="26" width="220" height="88" rx="10" fill={INK} />
      <g clipPath="url(#sc-video-clip)">
        <g className="sc-film">
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i}>
              <rect x={18 + i * 64} y="42" width="56" height="56" rx="6" fill={i % 2 ? "#fff" : "#c9ceff"} />
              <path d={`M${26 + i * 64} 90l14-14 10 8 8-6 16 12z`} fill={INK} opacity="0.55" />
              {[0, 1, 2, 3].map((h) => (
                <g key={h}>
                  <rect x={20 + i * 64 + h * 15} y="30" width="8" height="6" rx="1.5" fill="#fff" opacity="0.8" />
                  <rect x={20 + i * 64 + h * 15} y="104" width="8" height="6" rx="1.5" fill="#fff" opacity="0.8" />
                </g>
              ))}
            </g>
          ))}
        </g>
      </g>
      <rect x="119" y="18" width="4" height="104" rx="2" fill="var(--marigold)" stroke={INK} strokeWidth="1.5" />
    </svg>
  )
}

function AudioScene() {
  const bars = [0.4, 0.7, 0.5, 0.95, 0.6, 0.8, 0.35, 1, 0.55, 0.75, 0.45, 0.9, 0.5, 0.65]
  return (
    <svg viewBox="0 0 240 140" className="h-full w-full">
      {bars.map((h, i) => (
        <rect
          key={i}
          className="sc-bar"
          style={{ animationDelay: `${i * 45}ms`, transformOrigin: `${24 + i * 14.5}px 70px` }}
          x={20 + i * 14.5}
          y={70 - h * 50}
          width="8"
          height={h * 100}
          rx="4"
          fill={INK}
        />
      ))}
    </svg>
  )
}

function ImageScene() {
  // a photo, and crop corners that close in on it
  return (
    <svg viewBox="0 0 240 140" className="h-full w-full overflow-visible">
      <g className="sc-photo" style={{ transformOrigin: "120px 70px" }}>
        <rect x="66" y="22" width="108" height="96" rx="8" fill="#fff" stroke={INK} strokeWidth="3" />
        <circle cx="146" cy="48" r="10" fill="var(--marigold)" stroke={INK} strokeWidth="2.5" />
        <path d="M70 108l30-34 22 22 16-12 32 28z" fill={INK} />
      </g>
      {[
        ["M52 34V12h22", "sc-crop-tl"],
        ["M166 12h22v22", "sc-crop-tr"],
        ["M188 106v22h-22", "sc-crop-br"],
        ["M74 128H52v-22", "sc-crop-bl"],
      ].map(([d, cls]) => (
        <path key={cls} className={`sc-crop ${cls}`} d={d} stroke={INK} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  )
}

function SpeechScene() {
  // a voice becomes words
  const bars = [0.5, 0.9, 0.6, 1, 0.45, 0.8]
  return (
    <svg viewBox="0 0 240 140" className="h-full w-full">
      {bars.map((h, i) => (
        <rect
          key={i}
          className="sc-voice"
          style={{ animationDelay: `${i * 50}ms`, transformOrigin: `${30 + i * 13}px 70px` }}
          x={26 + i * 13}
          y={70 - h * 34}
          width="8"
          height={h * 68}
          rx="4"
          fill={INK}
        />
      ))}
      <path d="M112 70h14m-5-6 6 6-6 6" stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          className="sc-word"
          style={{ animationDelay: `${220 + i * 110}ms`, transformOrigin: "140px 0" }}
          x="140"
          y={40 + i * 17}
          width={i === 3 ? 46 : 78}
          height="8"
          rx="4"
          fill={INK}
        />
      ))}
    </svg>
  )
}

/** A made-up 7 × 7 QR-like pattern (fixed, so server and browser draw the same) */
const qr = [
  "1110111",
  "1010101",
  "1110111",
  "0001000",
  "1101011",
  "0110110",
  "1011101",
]

function UtilityScene() {
  return (
    <svg viewBox="0 0 240 140" className="h-full w-full">
      <rect x="72" y="14" width="112" height="112" rx="12" fill="#fff" stroke={INK} strokeWidth="3" />
      {qr.flatMap((row, y) =>
        [...row].map((cell, x) =>
          cell === "1" ? (
            <rect
              key={`${x}-${y}`}
              className="sc-qr"
              style={{ animationDelay: `${(x + y) * 40}ms`, transformOrigin: `${90 + x * 13 + 5}px ${32 + y * 13 + 5}px` }}
              x={90 + x * 13}
              y={32 + y * 13}
              width="11"
              height="11"
              rx="2"
              fill={INK}
            />
          ) : null
        )
      )}
    </svg>
  )
}

const scenes: Record<CategoryId, () => React.ReactNode> = {
  pdf: PdfScene,
  video: VideoScene,
  audio: AudioScene,
  image: ImageScene,
  speech: SpeechScene,
  utility: UtilityScene,
}

export function CategoryScene({ id, className }: { id: CategoryId; className?: string }) {
  const Scene = scenes[id]
  return (
    <div aria-hidden="true" className={className}>
      <Scene />
    </div>
  )
}
