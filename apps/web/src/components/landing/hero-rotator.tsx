"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, m, useInView, type Variants } from "motion/react"
import { cn } from "cn"

/** What Toolbox does, one job at a time. Each takes the colour of its kind of file (text-safe). */
const phrases = [
  { words: ["Merge", "PDFs."], color: "var(--cat-pdf)" },
  { words: ["Shrink", "videos."], color: "var(--cat-video)" },
  { words: ["Cut", "out", "photos."], color: "var(--cat-image)" },
  { words: ["Copy", "text", "from", "scans."], color: "var(--cat-pdf)" },
]

/** How long each phrase stays (ms); the first waits for the headline to finish */
const FIRST_WAIT = 2800
const INTERVAL = 2200

const line: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
  exit: { transition: { staggerChildren: 0.035 } },
}

// In calm mode Motion drops the y movement and keeps the opacity, so this becomes a cross-fade
const word: Variants = {
  hidden: { y: "110%", opacity: 0 },
  show: {
    y: "0%",
    opacity: 1,
    transition: { y: { type: "spring", stiffness: 340, damping: 26 }, opacity: { duration: 0.3, ease: [0.23, 1, 0.32, 1] } },
  },
  exit: {
    y: "-110%",
    opacity: 0,
    transition: { duration: 0.32, ease: [0.65, 0, 0.35, 1] },
  },
}

/**
 * A line under the hero headline that shows the jobs one by one, each sliding up out of a slot.
 * It plays through once and settles back on the first job (WCAG 2.2.2), and it waits while the
 * mouse is on it, while anything in the hero has keyboard focus, while it is off screen and while
 * the tab is hidden. Screen readers get one static sentence instead of the moving words.
 */
export function HeroRotator({ className }: { className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const inView = useInView(ref)
  const [step, setStep] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)

  const done = step >= phrases.length
  const paused = hovered || focused || !inView
  const phrase = phrases[step % phrases.length]

  // keyboard focus anywhere in the hero pauses the line
  useEffect(() => {
    const section = ref.current?.closest("section")
    if (!section) return
    const onIn = () => setFocused(true)
    const onOut = (event: FocusEvent) => {
      if (!section.contains(event.relatedTarget as Node | null)) setFocused(false)
    }
    section.addEventListener("focusin", onIn)
    section.addEventListener("focusout", onOut)
    return () => {
      section.removeEventListener("focusin", onIn)
      section.removeEventListener("focusout", onOut)
    }
  }, [])

  useEffect(() => {
    if (done || paused) return
    let timer = 0
    const tick = () => {
      // a hidden tab waits too, and tries again a moment later
      if (document.hidden) {
        timer = window.setTimeout(tick, 500)
        return
      }
      setStep((s) => s + 1)
    }
    timer = window.setTimeout(tick, step === 0 ? FIRST_WAIT : INTERVAL)
    return () => window.clearTimeout(timer)
  }, [step, done, paused])

  return (
    <p
      ref={ref}
      className={cn("flex items-center gap-3", className)}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true)
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <span className="sr-only">Toolbox can merge PDFs, shrink videos, cut out photos and copy text from scans.</span>
      {/* a short stroke of marigold paint, like the start of a lorry's slogan */}
      <span aria-hidden="true" className="h-[0.32em] w-[1.4em] shrink-0 rounded-full bg-[var(--marigold)]" />
      <span aria-hidden="true" className="grid overflow-hidden py-[0.08em] leading-[1.12]">
        <AnimatePresence initial={false}>
          <m.span
            key={step}
            className="col-start-1 row-start-1 whitespace-nowrap"
            style={{ color: phrase.color }}
            variants={line}
            initial="hidden"
            animate="show"
            exit="exit"
          >
            {phrase.words.map((w, i) => (
              <span key={i}>
                {i > 0 && " "}
                <m.span className="inline-block" variants={word}>
                  {w}
                </m.span>
              </span>
            ))}
          </m.span>
        </AnimatePresence>
      </span>
    </p>
  )
}
