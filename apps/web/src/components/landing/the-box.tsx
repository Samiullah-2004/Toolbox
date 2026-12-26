"use client"

import { useEffect, useId, useRef, useState } from "react"
import Link from "next/link"
import {
  animate,
  AnimatePresence,
  m,
  type AnimationPlaybackControls,
  type MotionValue,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react"
import { ArrowRight, ChevronRight, Hand } from "lucide-react"
import { cn } from "cn"
import { Mascot } from "@/components/brand/mascot"
import { GifFrames, LinkCard, NoticePhoto, NoticeText, PdfHeavy, PdfLight, PhotoCutout, PhotoRoom, QrCode, SoundWave, VideoFrame } from "@/components/landing/box-art"
import { formatBytes } from "@/lib/format"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"
import type { CategoryId } from "@/lib/tools"

type Side = { name: string; size?: number; Art: () => React.ReactNode }
type Example = { tool: string; toolName: string; category: CategoryId; verb: string; before: Side; after: Side }

const MB = 1024 * 1024
/** Where the card's top edge sits in the stage (room above for Mistri) */
const TOP = 132

/** One example per kind of file: real tools, real-looking numbers */
const examples: Example[] = [
  {
    tool: "compress-pdf",
    toolName: "Compress PDF",
    category: "pdf",
    verb: "Shrunk",
    before: { name: "notes.pdf", size: 8.4 * MB, Art: PdfHeavy },
    after: { name: "notes.pdf", size: 1.1 * MB, Art: PdfLight },
  },
  {
    tool: "remove-background",
    toolName: "Remove Background",
    category: "image",
    verb: "Cut out",
    before: { name: "photo.jpg", size: 2.6 * MB, Art: PhotoRoom },
    after: { name: "photo.png", size: 1.4 * MB, Art: PhotoCutout },
  },
  {
    tool: "video-to-mp3",
    toolName: "Video to MP3",
    category: "audio",
    verb: "Turned into sound",
    before: { name: "lecture.mp4", size: 96 * MB, Art: () => <VideoFrame /> },
    after: { name: "lecture.mp3", size: 7.4 * MB, Art: SoundWave },
  },
  {
    tool: "ocr",
    toolName: "OCR (Urdu & English)",
    category: "pdf",
    verb: "Read out",
    before: { name: "notice.jpg", Art: NoticePhoto },
    after: { name: "notice.txt", Art: NoticeText },
  },
  {
    tool: "video-to-gif",
    toolName: "Video to GIF",
    category: "video",
    verb: "Made a GIF",
    before: { name: "clip.mp4", size: 18 * MB, Art: () => <VideoFrame /> },
    after: { name: "clip.gif", size: 3.2 * MB, Art: GifFrames },
  },
  {
    tool: "qr-code",
    toolName: "QR Code Maker",
    category: "utility",
    verb: "Made a QR code",
    before: { name: "Long link", Art: LinkCard },
    after: { name: "qr-code.png", Art: QrCode },
  },
]

const fill = (category: CategoryId) => `var(--fill-${category})`

/** Measures the stage, so the card, slot and path fit every screen from 320 px up */
function useWidth(ref: React.RefObject<HTMLElement | null>, fallback: number) {
  const [width, setWidth] = useState(fallback)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return width
}

/**
 * The landing page's signature: a file card you push through Mistri's toolbox. The part of the card
 * that has crossed the glowing slot is already converted, live, under your finger (direct
 * manipulation: the visitor does what the site does). Let go early and it springs back; past half
 * way, or with a flick, it goes through and the next file comes.
 *
 * Keyboard: the card is a slider (arrows move it, Enter sends it through). With reduced motion
 * nothing moves by itself, and the card jumps instead of gliding.
 */
export function TheBox() {
  const stageRef = useRef<HTMLDivElement>(null)
  const mascotRef = useRef<SVGSVGElement>(null)
  const statusId = useId()
  const reduced = useReducedMotionSafe()
  const width = useWidth(stageRef, 520)

  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<"idle" | "dragging" | "done">("idle")
  const [touched, setTouched] = useState(false)
  const touchedRef = useRef(false)
  const [doneCount, setDoneCount] = useState(0)
  const [announce, setAnnounce] = useState("")
  const example = examples[index]

  // geometry: the slot is in the middle; the card starts just left of it and ends just right of it
  const card = Math.round(Math.min(184, Math.max(118, width * 0.36)))
  const gap = Math.round(card * 0.14)
  const slotX = width / 2
  const startLeft = slotX - gap - card
  const travel = card + gap * 2
  const cardHeight = Math.round(card * 1.1) + 44

  // x: how far the card has travelled (0 to travel). Everything else is derived from it.
  const x = useMotionValue(0)
  // the card itself leaving and arriving between examples (one card element is reused, so keyboard
  // focus stays on it and nothing is drawn twice)
  const leave = useMotionValue(0)
  const fade = useMotionValue(1)
  const rise = useMotionValue(0)
  // the animation driving x right now, and a counter so a finished push only counts for its own file
  const running = useRef<AnimationPlaybackControls | null>(null)
  const hint = useRef<AnimationPlaybackControls | null>(null)
  const turn = useRef(0)
  const split = useTransform(x, (v) => Math.min(card, Math.max(0, card + gap - v))) // px of the card still before the slot
  const crossed = useTransform(split, (s) => 1 - s / card)
  const beforeClip = useTransform(split, (s) => `inset(0 ${card - s}px 0 0)`)
  const afterClip = useTransform(split, (s) => `inset(0 0 0 ${s}px)`)
  // the card leans with its speed, like paper pushed across a table
  const velocity = useVelocity(x)
  const rotate = useSpring(useTransform(velocity, [-1200, 0, 1200], [-5, 0, 5]), { stiffness: 260, damping: 24 })
  // the machine glows while the file is inside it
  const glowAmount = useTransform(crossed, [0, 0.02, 0.98, 1], [0, 1, 1, 0])
  const glow = useTransform(glowAmount, (g) => `0 0 ${12 + g * 40}px ${g * 6}px color-mix(in oklch, ${fill(example.category)} ${35 + g * 45}%, transparent)`)
  const size = useTransform(crossed, (f) => {
    const { before, after } = example
    if (before.size === undefined || after.size === undefined) return f < 0.5 ? before.name : after.name
    return formatBytes(Math.round(before.size + (after.size - before.size) * f))
  })

  // Mistri watches the card
  useMotionValueEvent(x, "change", (v) => {
    const svg = mascotRef.current
    if (!svg) return
    const look = Math.max(-1, Math.min(1, (v / travel) * 2 - 1)) * 6
    svg.style.setProperty("--look-x", `${look.toFixed(2)}px`)
    svg.style.setProperty("--look-y", "4px")
  })

  const finish = () => {
    setPhase("done")
    setDoneCount((n) => n + 1)
    const { before, after } = example
    setAnnounce(
      before.size !== undefined && after.size !== undefined
        ? `${example.verb}: ${before.name} went from ${formatBytes(before.size)} to ${formatBytes(after.size)}.`
        : `${example.verb}: ${before.name} is now ${after.name}.`
    )
    try {
      navigator.vibrate?.(12)
    } catch {}
  }

  /** The visitor has taken over: the one-time hint stops for good */
  const touch = () => {
    touchedRef.current = true
    hint.current?.stop()
    setTouched(true)
  }

  const sendThrough = () => {
    if (phase === "done") return
    touch()
    running.current?.stop()
    if (reduced) {
      x.jump(travel)
      finish()
      return
    }
    const mine = turn.current
    const push = animate(x, travel, { type: "spring", stiffness: 320, damping: 32, restDelta: 0.5 })
    running.current = push
    push.then(() => {
      if (turn.current === mine && running.current === push) finish()
    })
  }

  const springBack = () => {
    running.current?.stop()
    if (reduced) x.jump(0)
    else running.current = animate(x, 0, { type: "spring", stiffness: 420, damping: 30 })
  }

  /** The card leaves (to the right after a push, or fades if it was never pushed), then the next file comes in */
  const goTo = async (next: number) => {
    const mine = ++turn.current
    running.current?.stop()
    const target = ((next % examples.length) + examples.length) % examples.length
    if (!reduced) {
      const pushed = phase === "done"
      await Promise.all([
        animate(fade, 0, { duration: pushed ? 0.32 : 0.18 }),
        pushed ? animate(leave, 48, { duration: 0.32, ease: [0.23, 1, 0.32, 1] }) : Promise.resolve(),
      ])
      if (turn.current !== mine) return
    }
    setIndex(target)
    setPhase("idle")
    x.jump(0)
    leave.jump(0)
    if (reduced) {
      fade.jump(1)
      return
    }
    rise.jump(24)
    animate(fade, 1, { duration: 0.3 })
    animate(rise, 0, { type: "spring", stiffness: 300, damping: 26 })
  }

  useEffect(
    () => () => {
      turn.current++
      running.current?.stop()
      hint.current?.stop()
    },
    []
  )

  // after a file goes through, the next one comes in
  useEffect(() => {
    if (phase !== "done") return
    const timer = setTimeout(() => goTo(index + 1), 1700)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, index])

  // one hint, once: the first time the Box is on screen, the card slides half way in and back, so
  // people see that it can be pushed. Never repeats; never for reduced motion; never once touched.
  const inView = useInView(stageRef, { amount: 0.6, once: true })
  useEffect(() => {
    if (!inView || reduced || touchedRef.current) return
    let cancelled = false
    const stopped = () => cancelled || touchedRef.current
    const timer = setTimeout(async () => {
      if (stopped()) return
      const there = animate(x, travel * 0.62, { duration: 1.1, ease: [0.77, 0, 0.175, 1] })
      hint.current = there
      await there
      if (stopped()) return
      await new Promise((r) => setTimeout(r, 450))
      if (stopped()) return
      hint.current = animate(x, 0, { type: "spring", stiffness: 300, damping: 26 })
    }, 900)
    return () => {
      cancelled = true
      clearTimeout(timer)
      hint.current?.stop()
    }
    // only the first view counts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView])

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (phase === "done") return
    const step = travel / 10
    const keys: Record<string, () => void> = {
      ArrowRight: () => x.set(Math.min(travel, x.get() + step)),
      ArrowUp: () => x.set(Math.min(travel, x.get() + step)),
      ArrowLeft: () => x.set(Math.max(0, x.get() - step)),
      ArrowDown: () => x.set(Math.max(0, x.get() - step)),
      Home: () => x.set(0),
      End: sendThrough,
      Enter: sendThrough,
      " ": sendThrough,
    }
    const action = keys[event.key]
    if (!action) return
    event.preventDefault()
    touch()
    if (event.key.startsWith("Arrow") || event.key === "Home") running.current?.stop()
    action()
    if (x.get() >= travel - 0.5 && event.key.startsWith("Arrow")) finish()
  }

  // in steps of 10, so dragging doesn't redraw the whole Box on every frame
  const [valueNow, setValueNow] = useState(0)
  useMotionValueEvent(crossed, "change", (f) => setValueNow(Math.round(f * 10) * 10))
  const valueText =
    valueNow === 0 ? `${example.before.name}, not started` : valueNow === 100 ? `${example.after.name}, done` : `${valueNow}% through the toolbox`

  const Before = example.before.Art
  const After = example.after.Art

  return (
    <div className="relative">
      <div
        ref={stageRef}
        className="relative overflow-hidden rounded-[2rem] border bg-card shadow-2xl shadow-black/20 dark:shadow-black/50"
        style={{ height: cardHeight + TOP + 72 }}
      >
        {/* the road: two lanes of dashes the card travels along */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 h-px opacity-60 [background-image:linear-gradient(90deg,var(--border)_50%,transparent_0)] [background-size:24px_1px]"
          style={{ top: TOP + cardHeight + 22 }}
        />

        {/* where the file comes out: an outline of the finished file, waiting */}
        <div
          aria-hidden="true"
          className="absolute flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-foreground/15 text-center"
          style={{ left: startLeft + travel, top: TOP, width: card, height: cardHeight }}
        >
          <span className="px-2 text-xs font-semibold text-muted-foreground">{example.after.name}</span>
          {example.after.size !== undefined && <span className="font-mono text-xs text-muted-foreground">{formatBytes(example.after.size)}</span>}
        </div>

        {/* Mistri sits on top of the machine and watches the file */}
        <div aria-hidden="true" className="absolute z-20 -translate-x-1/2" style={{ left: slotX + 6, top: TOP - 104, width: 128 }}>
          <Mascot ref={mascotRef} mood={phase === "dragging" ? "working" : "happy"} label="" className="drop-shadow-xl" />
        </div>

        {/* the file card (one element for every example, so focus stays on it) */}
        <m.div className="absolute" style={{ left: startLeft, top: TOP, width: card, height: cardHeight, x: leave, y: rise, opacity: fade }}>
            <m.div
              role="slider"
              tabIndex={0}
              aria-label={`Push ${example.before.name} through the toolbox (${example.toolName})`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={valueNow}
              aria-valuetext={valueText}
              aria-describedby={statusId}
              drag={phase === "done" ? false : "x"}
              dragConstraints={{ left: 0, right: travel }}
              dragElastic={0.06}
              dragMomentum={false}
              onDragStart={() => {
                touch()
                running.current?.stop()
                setPhase("dragging")
              }}
              onDragEnd={(_, info) => {
                setPhase("idle")
                // a flick counts as much as distance (velocity in px/s)
                if (x.get() > travel * 0.5 || info.velocity.x > 500) sendThrough()
                else springBack()
              }}
              onKeyDown={onKeyDown}
              whileDrag={{ scale: 1.04 }}
              style={{ x, rotate: reduced ? 0 : rotate }}
              className="relative size-full cursor-grab touch-pan-y rounded-2xl outline-none select-none active:cursor-grabbing focus-visible:ring-4 focus-visible:ring-ring/60"
            >
              <FileFace side={example.before} clip={beforeClip}>
                <Before />
              </FileFace>
              <FileFace side={example.after} clip={afterClip} done>
                <After />
              </FileFace>
            </m.div>
        </m.div>

        {/* the machine: a truck-paint column the card passes through. It sits in front of the card,
            so the file really goes into it and comes out the other side. */}
        <m.div
          aria-hidden="true"
          className="absolute z-10 flex -translate-x-1/2 flex-col items-center justify-evenly overflow-hidden rounded-[14px] ring-2 ring-black/25"
          style={{ left: slotX, top: TOP - 22, width: 30, height: cardHeight + 44, background: fill(example.category), boxShadow: glow }}
        >
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className={cn("size-2 rounded-full", i % 2 ? "bg-white/90" : "bg-[#0a0b1a]/70")} />
          ))}
        </m.div>

        {/* a small burst when a file comes through (once per file) */}
        <AnimatePresence>
          {phase === "done" && !reduced && (
            <div key={doneCount} aria-hidden="true" className="pointer-events-none absolute" style={{ left: slotX + gap + card / 2, top: TOP + cardHeight / 2 }}>
              {Array.from({ length: 12 }, (_, i) => {
                const angle = (i / 12) * Math.PI * 2
                const distance = card * (0.62 + (i % 3) * 0.12)
                const paints = ["pdf", "video", "audio", "image", "speech", "utility"] as const
                return (
                  <m.span
                    key={i}
                    className="absolute size-2.5 rounded-[3px]"
                    style={{ background: `var(--fill-${paints[i % 6]})` }}
                    initial={{ x: 0, y: 0, opacity: 1, scale: 0.6, rotate: 0 }}
                    animate={{ x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, opacity: 0, scale: 1.1, rotate: 120 }}
                    transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
                  />
                )
              })}
            </div>
          )}
        </AnimatePresence>

        {/* first-time hint on the card's path */}
        <AnimatePresence>
          {!touched && (
            <m.p
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.6 } }}
              exit={{ opacity: 0 }}
              className="absolute flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
              style={{ left: Math.max(16, startLeft), top: TOP + cardHeight + 34 }}
            >
              <Hand className="size-3.5" />
              Drag the file through the box
            </m.p>
          )}
        </AnimatePresence>

        {/* the size, changing as the card crosses */}
        <div className="absolute right-4 flex items-baseline gap-2 sm:right-5" style={{ top: TOP + cardHeight + 32 }}>
          <m.span className="font-mono text-sm font-semibold tabular-nums">{size}</m.span>
        </div>
      </div>

      {/* what this example was, the real tool, and the other examples */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Link
          href={`/tools/${example.tool}`}
          className="group pressable inline-flex min-h-11 items-center gap-2 rounded-full pr-2 text-sm font-semibold"
        >
          <span className="size-3 rounded-full" style={{ background: fill(example.category) }} aria-hidden="true" />
          <span className="link-underline">Open {example.toolName}</span>
          <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
        <div className="flex items-center gap-1" role="group" aria-label="Other examples">
          {examples.map((e, i) => (
            <button
              key={e.tool}
              type="button"
              onClick={() => {
                touch()
                if (i !== index) goTo(i)
              }}
              aria-label={`${e.toolName} example`}
              aria-pressed={i === index}
              className="pressable relative flex size-7 items-center justify-center rounded-full"
            >
              <span
                className={cn("block rounded-full transition-[width,height,opacity] duration-300", i === index ? "h-2.5 w-6" : "size-2.5 opacity-45 hover:opacity-80")}
                style={{ background: fill(e.category) }}
              />
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              touch()
              goTo(index + 1)
            }}
            className="pressable ml-1 inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Next
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
      <p id={statusId} aria-live="polite" className="sr-only">
        {announce}
      </p>
    </div>
  )
}

/** One face of the file card (before or after), cut at the slot by `clip` */
function FileFace({ side, clip, done, children }: { side: Side; clip: MotionValue<string>; done?: boolean; children: React.ReactNode }) {
  return (
    <m.div
      aria-hidden="true"
      className={cn(
        "absolute inset-0 flex flex-col overflow-hidden rounded-2xl bg-white text-[#0a0b1a] shadow-xl ring-1 ring-black/10",
        done && "shadow-[0_18px_40px_-12px_rgb(0_0_0/0.45)]"
      )}
      style={{ clipPath: clip }}
    >
      <div className="min-h-0 flex-1">{children}</div>
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-t border-black/10 px-3">
        <span className="truncate text-xs font-semibold">{side.name}</span>
        {side.size !== undefined && <span className="shrink-0 font-mono text-[0.68rem] text-[#50546e]">{formatBytes(side.size)}</span>}
      </div>
    </m.div>
  )
}
