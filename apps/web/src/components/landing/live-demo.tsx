"use client"

import { useId, useRef, useState } from "react"
import Link from "next/link"
import { m } from "motion/react"
import { ArrowRight, AudioWaveform, Crop, FileDown, Pause, Play, Scissors } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"

/* ---------- Scene 1: Compress PDF (an animated loop) ---------- */

function CompressScene() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6">
      <div role="img" aria-label="A 4.2 MB PDF is made smaller: it becomes 1.1 MB, with every page kept." className="flex flex-col items-center gap-6">
        <div aria-hidden="true" className="relative h-44 w-36 motion-safe:animate-[demo-squeeze_4.5s_cubic-bezier(0.65,0,0.35,1)_infinite] sm:h-52 sm:w-44">
          {/* two pages behind, then the front page with text lines and a photo */}
          <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-xl border bg-card/60" />
          <div className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-xl border bg-card/80" />
          <div className="absolute inset-0 flex flex-col gap-2 rounded-xl border bg-white p-4 shadow-xl shadow-black/20">
            <div className="h-2.5 w-2/3 rounded-full bg-neutral-800" />
            <div className="h-14 rounded-md bg-[linear-gradient(135deg,var(--cat-image),var(--cat-audio))] opacity-80" />
            {[90, 75, 85, 60].map((w) => (
              <div key={w} className="h-1.5 rounded-full bg-neutral-300" style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>
        <div aria-hidden="true" className="w-48">
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full origin-left scale-x-0 rounded-full bg-primary motion-safe:animate-[demo-fill_4.5s_cubic-bezier(0.65,0,0.35,1)_infinite] motion-reduce:scale-x-100" />
          </div>
          <div className="relative mt-3 h-8 text-center font-mono text-2xl font-semibold tabular-nums">
            <span className="absolute inset-0 motion-safe:animate-[demo-out_4.5s_ease_infinite] motion-reduce:hidden">4.2 MB</span>
            <span className="absolute inset-0 text-success opacity-0 motion-safe:animate-[demo-in_4.5s_ease_infinite] motion-reduce:opacity-100">
              1.1 MB
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------- Scene 2: Remove background (drag to compare) ---------- */

function Portrait({ cutout }: { cutout?: boolean }) {
  return (
    <svg viewBox="0 0 320 240" className="absolute inset-0 size-full" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      {cutout ? (
        <>
          {/* the see-through checkerboard every editor uses for "no pixels here" */}
          <defs>
            <pattern id="checker" width="20" height="20" patternUnits="userSpaceOnUse">
              <rect width="20" height="20" fill="#f4f4f5" />
              <rect width="10" height="10" fill="#d4d4d8" />
              <rect x="10" y="10" width="10" height="10" fill="#d4d4d8" />
            </pattern>
          </defs>
          <rect width="320" height="240" fill="url(#checker)" />
        </>
      ) : (
        <>
          <rect width="320" height="240" fill="#7dd3fc" />
          <rect y="150" width="320" height="90" fill="#86efac" />
          <circle cx="260" cy="50" r="26" fill="#fde047" />
          <rect x="20" y="70" width="40" height="80" rx="6" fill="#a78bfa" />
          <rect x="70" y="95" width="30" height="55" rx="6" fill="#f9a8d4" />
          <rect x="230" y="100" width="60" height="50" rx="6" fill="#fdba74" />
        </>
      )}
      {/* the person, the same in both pictures */}
      <ellipse cx="160" cy="250" rx="72" ry="64" fill="#1e3a8a" />
      <rect x="146" y="150" width="28" height="30" fill="#f2c9a0" />
      <circle cx="160" cy="118" r="42" fill="#f2c9a0" />
      <path d="M118 112c0-30 20-48 42-48s42 18 42 48c-10-16-26-22-42-22s-32 6-42 22z" fill="#1f2937" />
      <circle cx="145" cy="120" r="4" fill="#1f2937" />
      <circle cx="175" cy="120" r="4" fill="#1f2937" />
      <path d="M148 138q12 9 24 0" stroke="#1f2937" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  )
}

function CutoutScene() {
  const [position, setPosition] = useState(55)
  const id = useId()
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4">
      <div className="relative aspect-[4/3] w-full max-w-sm overflow-hidden rounded-2xl border shadow-xl shadow-black/20">
        <Portrait />
        {/* the cut-out sits on top and shows from the slider to the right */}
        <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${position}%)` }}>
          <Portrait cutout />
        </div>
        <div aria-hidden="true" className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.2)]" style={{ left: `${position}%` }}>
          <span className="absolute top-1/2 left-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-neutral-800 shadow-lg">
            ↔
          </span>
        </div>
        <span aria-hidden="true" className="absolute top-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
          Before
        </span>
        <span aria-hidden="true" className="absolute top-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
          After
        </span>
      </div>
      <label htmlFor={id} className="text-sm text-muted-foreground">
        Drag to compare the photo before and after
      </label>
      {/* a real slider: works with a mouse, a finger and the arrow keys */}
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        value={position}
        onChange={(event) => setPosition(Number(event.target.value))}
        className="w-full max-w-sm accent-[var(--primary)]"
        aria-valuetext={`${position}% shows the original photo`}
      />
    </div>
  )
}

/* ---------- Scene 3: Resize photo (resolution and aspect ratio, live) ---------- */

const ratios = [
  { id: "16:9", w: 16, h: 9 },
  { id: "4:3", w: 4, h: 3 },
  { id: "1:1", w: 1, h: 1 },
  { id: "Passport", w: 35, h: 45 },
] as const

function ResizeScene() {
  const [width, setWidth] = useState(1280)
  const [ratio, setRatio] = useState<(typeof ratios)[number]>(ratios[0])
  const id = useId()
  const height = Math.round((width * ratio.h) / ratio.w)
  const megapixels = (width * height) / 1_000_000
  // the preview box grows with the chosen width (up to the panel), and keeps the shape
  const scale = 0.3 + (width - 240) / (1920 - 240) * 0.7
  // container units (the preview area is a size container) keep every shape inside it, tall or wide
  const box = {
    width: `min(${scale * 100}cqw, ${(scale * 100 * ratio.w) / ratio.h}cqh)`,
    aspectRatio: `${ratio.w} / ${ratio.h}`,
  }

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex h-44 items-center justify-center rounded-2xl border border-dashed bg-muted/40 p-3 [container-type:size] sm:h-56">
        <m.div
          layout
          transition={{ type: "spring", stiffness: 260, damping: 26 }}
          className="relative overflow-hidden rounded-lg bg-[linear-gradient(135deg,var(--cat-audio),var(--cat-image)_55%,var(--saffron))] shadow-xl shadow-black/20"
          style={box}
          aria-hidden="true"
        >
          {/* a tiny pixel grid shows that a photo is made of squares of colour */}
          <div className="absolute inset-0 opacity-25 [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:12px_12px]" />
        </m.div>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Size", `${width} × ${height} px`],
          ["Shape", ratio.id === "Passport" ? "35 × 45 mm" : ratio.id],
          ["Pixels", `${megapixels.toFixed(1)} MP`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-muted/60 px-2 py-2">
            <dt className="eyebrow text-[0.6rem] text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Shape of the photo">
          {ratios.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={r.id === ratio.id}
              onClick={() => setRatio(r)}
              className={cn(
                "h-9 rounded-full border px-3.5 text-sm font-medium transition-colors",
                r.id === ratio.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
              )}
            >
              {r.id}
            </button>
          ))}
        </div>
        <label htmlFor={id} className="flex items-center justify-between text-sm text-muted-foreground">
          Width <span aria-hidden="true" className="font-mono tabular-nums">{width} px</span>
        </label>
        <input
          id={id}
          type="range"
          min={240}
          max={1920}
          step={40}
          value={width}
          onChange={(event) => setWidth(Number(event.target.value))}
          className="w-full accent-[var(--primary)]"
          aria-valuetext={`${width} by ${height} pixels`}
        />
      </div>
    </div>
  )
}

/* ---------- Scene 4: Video to MP3 (frames become sound) ---------- */

function Mp3Scene() {
  const frames = Array.from({ length: 6 })
  const bars = [0.5, 0.8, 0.4, 1, 0.65, 0.9, 0.35, 0.75, 0.55, 0.95, 0.45, 0.7]
  return (
    <div
      role="img"
      aria-label="A video's frames go in, and only its sound comes out as an MP3 file."
      className="flex h-full flex-col items-center justify-center gap-6 sm:flex-row sm:gap-8"
    >
      {/* a film strip: a video is many still pictures (frames) shown quickly */}
      <div aria-hidden="true" className="w-full max-w-56 overflow-hidden rounded-xl border bg-neutral-900 py-2">
        <div className="flex w-max gap-2 px-2 motion-safe:animate-[demo-roll_6s_linear_infinite]">
          {[...frames, ...frames].map((_, i) => (
            <div key={i} className="flex h-16 w-20 shrink-0 items-end rounded-md bg-[linear-gradient(160deg,var(--cat-video),var(--cat-pdf))] p-1">
              <span className="font-mono text-[0.55rem] text-white/80">{String((i % frames.length) + 1).padStart(2, "0")}</span>
            </div>
          ))}
        </div>
      </div>
      <ArrowRight className="size-6 rotate-90 text-muted-foreground sm:rotate-0" aria-hidden="true" />
      <div aria-hidden="true" className="flex flex-col items-center gap-3">
        <div className="flex h-24 items-center gap-1.5">
          {bars.map((height, i) => (
            <span
              key={i}
              className="w-2 rounded-full bg-cat-audio motion-safe:animate-[demo-bar_1.1s_ease-in-out_infinite]"
              style={{ height: `${height * 100}%`, animationDelay: `${i * 90}ms` }}
            />
          ))}
        </div>
        <span className="rounded-full bg-muted px-3 py-1 font-mono text-sm font-semibold">lecture.mp3</span>
      </div>
    </div>
  )
}

/* ---------- The demo ---------- */

const scenes = [
  {
    id: "compress",
    label: "Compress PDF",
    icon: FileDown,
    href: "/tools/compress-pdf",
    title: "A 4 MB form, under the portal's 2 MB limit",
    text: "Pictures inside the PDF are made smaller step by step, until the file fits. Text stays sharp and every page is kept.",
    idea: "Image processing: fewer pixels and stronger compression",
    Scene: CompressScene,
  },
  {
    id: "cutout",
    label: "Remove background",
    icon: Scissors,
    href: "/tools/remove-background",
    title: "The background is gone, the person stays",
    text: "A small AI model finds the person. Every other pixel becomes see-through, shown as the grey checkerboard.",
    idea: "Raster images: each pixel has red, green, blue and see-through (alpha)",
    Scene: CutoutScene,
  },
  {
    id: "resize",
    label: "Resize photo",
    icon: Crop,
    href: "/tools/resize-image",
    title: "Exactly the size a form asks for",
    text: "Pick a shape and a width. The height follows, so the photo never looks stretched.",
    idea: "Resolution, aspect ratio and megapixels, worked out live",
    Scene: ResizeScene,
  },
  {
    id: "mp3",
    label: "Video to MP3",
    icon: AudioWaveform,
    href: "/tools/video-to-mp3",
    title: "Keep the lecture, drop the video",
    text: "A video is a fast run of still frames plus a sound track. Toolbox keeps only the sound, so a 300 MB video becomes a small MP3.",
    idea: "Frames and frame rate: a video is many still pictures per second",
    Scene: Mp3Scene,
  },
] as const

/** "Watch it work": four small scenes that show what the tools do. Tabs, with arrow keys too. */
export function LiveDemo() {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const base = useId()
  const scene = scenes[active]

  const focusTab = (index: number) => {
    const next = (index + scenes.length) % scenes.length
    setActive(next)
    tabs.current[next]?.focus()
  }

  return (
    <div className="demo overflow-hidden rounded-[2rem] border bg-card shadow-2xl shadow-black/10" data-paused={paused || undefined}>
      <div className="flex items-center gap-2 border-b p-2 sm:p-3">
        <div role="tablist" aria-label="Pick a demo" className="no-scrollbar grid flex-1 grid-cols-2 gap-1 sm:flex sm:overflow-x-auto">
          {scenes.map((s, i) => {
            const Icon = s.icon
            const selected = i === active
            return (
              <button
                key={s.id}
                ref={(node) => {
                  tabs.current[i] = node
                }}
                id={`${base}-tab-${s.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls={`${base}-panel`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(i)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowRight") focusTab(i + 1)
                  else if (event.key === "ArrowLeft") focusTab(i - 1)
                  else if (event.key === "Home") focusTab(0)
                  else if (event.key === "End") focusTab(scenes.length - 1)
                  else return
                  event.preventDefault()
                }}
                className={cn(
                  "relative flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 py-1.5 text-left text-[0.8125rem] leading-tight font-medium sm:h-11 sm:px-3.5 sm:text-sm sm:whitespace-nowrap transition-colors",
                  selected ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {selected && (
                  <m.span layoutId="demo-tab" className="absolute inset-0 -z-0 rounded-xl bg-muted" transition={{ type: "spring", stiffness: 420, damping: 36 }} />
                )}
                <Icon className="relative size-4 shrink-0" aria-hidden="true" />
                <span className="relative">{s.label}</span>
              </button>
            )
          })}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Play the animations" : "Pause the animations"}
          aria-pressed={paused}
        >
          {paused ? <Play /> : <Pause />}
        </Button>
      </div>

      <div
        id={`${base}-panel`}
        role="tabpanel"
        aria-labelledby={`${base}-tab-${scene.id}`}
        className="grid gap-6 p-5 sm:p-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center lg:gap-10"
      >
        <m.div
          key={scene.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="min-h-72 sm:min-h-80"
        >
          <scene.Scene />
        </m.div>
        <m.div key={`${scene.id}-text`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: 0.05 }}>
          <h3 className="font-heading text-2xl font-bold sm:text-3xl">{scene.title}</h3>
          <p className="mt-3 leading-relaxed text-muted-foreground">{scene.text}</p>
          <p className="mt-4 inline-flex rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
            <span className="mr-1.5 font-semibold text-foreground">How it works:</span>
            {scene.idea}
          </p>
          <div className="mt-6">
            <Button asChild size="lg" className="group">
              <Link href={scene.href}>
                Try {scene.label}
                <ArrowRight className="transition-transform group-hover:translate-x-1" />
              </Link>
            </Button>
          </div>
        </m.div>
      </div>
    </div>
  )
}
