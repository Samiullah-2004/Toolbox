"use client"

import { useRef, useState } from "react"
import { m, useMotionValue, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react"
import { Check, Download } from "lucide-react"
import { cn } from "cn"
import { RevealTitle } from "@/components/motion/reveal"
import { tools } from "@/lib/tools"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"

/** The same three steps (and words) as the step bar on every tool page */
const steps = [
  { title: "Choose file", text: "Drop it in or pick it. Most tools never upload it: your own phone or laptop does the work." },
  { title: "Adjust", text: "Change what you want, or leave the settings as they are. They start at the best choice." },
  { title: "Download", text: "Press one button and save the result. Or send it straight on to the next tool." },
]

/**
 * How it works, told by one file. The section is pinned while you scroll through it, and the
 * scroll moves the file through the three steps: it drops into the box, a setting changes, it is
 * processed and comes out ready to download. Scrolling back plays it backwards (the user is in
 * control of the time). With reduced motion it is a still picture with the three steps beside it.
 */
export function Steps() {
  const ref = useRef<HTMLElement>(null)
  const reduced = useReducedMotionSafe()
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] })
  const [active, setActive] = useState(0)
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const step = p < 0.36 ? 0 : p < 0.68 ? 1 : 2
    setActive((old) => (old === step ? old : step))
  })

  if (reduced) {
    return (
      <section ref={ref} id="how" aria-labelledby="how-title" className="container-page py-24 sm:py-32">
        <Intro />
        <div className="mt-12 grid items-center gap-10 lg:grid-cols-2">
          <Stage progress={null} />
          <StepList active={-1} />
        </div>
      </section>
    )
  }

  return (
    // tall section: the inner part sticks while the page scrolls past 2.2 screens of it
    <section ref={ref} id="how" aria-labelledby="how-title" className="relative h-[230svh]">
      <div className="sticky top-[69px] flex h-[calc(100svh-69px)] min-h-[34rem] items-center overflow-hidden">
        <div className="container-page grid w-full items-center gap-6 lg:grid-cols-2 lg:gap-16">
          <div className="order-2 lg:order-1">
            <Intro />
            <StepList active={active} className="mt-6 lg:mt-10" />
          </div>
          <div className="order-1 lg:order-2">
            <Stage progress={scrollYProgress} />
          </div>
        </div>
        <ProgressRail progress={scrollYProgress} />
      </div>
    </section>
  )
}

function Intro() {
  return (
    <div>
      <RevealTitle id="how-title" className="title text-[clamp(2.25rem,6vw,4.5rem)] leading-[0.95]">
        Three steps, every time.
      </RevealTitle>
      <p className="mt-3 max-w-md text-muted-foreground max-lg:hidden">
        Learn it once and you can use all {tools.length} tools.
      </p>
    </div>
  )
}

function StepList({ active, className }: { active: number; className?: string }) {
  return (
    <ol className={cn("space-y-2 sm:space-y-3", className)}>
      {steps.map((step, i) => {
        const on = active === -1 || active === i
        return (
          <li
            key={step.title}
            aria-current={active === i ? "step" : undefined}
            className={cn(
              "flex gap-4 rounded-2xl p-3 transition-[background-color,color] duration-500 sm:p-4",
              active === i ? "bg-card ring-1 ring-border" : "",
              // waiting steps are quieter but stay readable (muted text keeps 4.5:1, no see-through fade)
              on ? "" : "text-muted-foreground"
            )}
          >
            <span
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full font-heading text-lg font-extrabold transition-colors duration-500",
                active > i || active === -1 ? "bg-success text-white dark:text-[#0a0b1a]" : active === i ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              )}
            >
              {active > i ? <Check className="size-5" aria-hidden="true" /> : i + 1}
            </span>
            <div className="min-w-0">
              <h3 className="title text-xl sm:text-2xl">{step.title}</h3>
              {/* on small phones only the current step's sentence shows, so the pinned screen fits;
                  the others are still read out by screen readers */}
              <p className={cn("mt-1 leading-relaxed text-muted-foreground", active !== -1 && active !== i && "max-sm:sr-only")}>{step.text}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** A thin line along the right edge: how far through the story you are */
function ProgressRail({ progress }: { progress: MotionValue<number> }) {
  return (
    <div aria-hidden="true" className="absolute top-1/2 right-3 h-40 w-1 -translate-y-1/2 overflow-hidden rounded-full bg-border sm:right-6">
      <m.div className="h-full w-full origin-top rounded-full bg-primary" style={{ scaleY: progress }} />
    </div>
  )
}

/**
 * The picture: a drop box, a file, a setting, a progress bar and a download button. `progress`
 * (0 to 1) drives everything; null shows the finished state, still.
 */
function Stage({ progress }: { progress: MotionValue<number> | null }) {
  const still = useMotionValue(1)
  const p = progress ?? still
  // 1. the file falls into the box
  const fileY = useTransform(p, [0.02, 0.24], ["-150%", "0%"])
  const fileRotate = useTransform(p, [0.02, 0.24], [-14, 0])
  const fileOpacity = useTransform(p, [0.02, 0.1], [0, 1])
  const boxGlow = useTransform(p, [0.08, 0.22, 0.34], [0, 1, 0.35])
  const boxBorder = useTransform(boxGlow, (g) => `color-mix(in oklch, var(--primary) ${Math.round(g * 100)}%, var(--border))`)
  // 2. a setting slides
  const knob = useTransform(p, [0.4, 0.62], ["8%", "70%"])
  const quality = useTransform(p, [0.4, 0.62], [92, 60])
  const qualityText = useTransform(quality, (q) => `${Math.round(q)}%`)
  const settingsOpacity = useTransform(p, [0.3, 0.4], [0.35, 1])
  // 3. it is processed and comes out
  const bar = useTransform(p, [0.7, 0.86], [0, 1])
  const tick = useTransform(p, [0.86, 0.94], [0, 1])
  const doneScale = useTransform(p, [0.86, 0.96], [0.9, 1])
  const doneOpacity = useTransform(p, [0.84, 0.92], [0, 1])
  const size = useTransform(p, [0.7, 0.86], [8.4, 1.1])
  const sizeText = useTransform(size, (s) => `${s.toFixed(1)} MB`)

  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-md rounded-[2rem] border bg-card p-4 shadow-2xl shadow-black/15 sm:p-6 dark:shadow-black/40">
      {/* the drop box */}
      <m.div
        className="relative flex h-36 items-center justify-center rounded-2xl border-2 border-dashed sm:h-44"
        style={{ borderColor: boxBorder }}
      >
        <m.div
          className="flex h-28 w-24 flex-col rounded-xl bg-white p-2.5 text-[#0a0b1a] shadow-xl ring-1 ring-black/10 sm:h-32 sm:w-28"
          style={{ y: fileY, rotate: fileRotate, opacity: fileOpacity }}
        >
          <span className="w-fit rounded bg-[var(--fill-pdf)] px-1.5 text-[0.6rem] font-extrabold">PDF</span>
          <span className="mt-2 h-1.5 w-4/5 rounded bg-black/15" />
          <span className="mt-1.5 h-1.5 w-3/5 rounded bg-black/15" />
          <span className="mt-1.5 h-1.5 w-4/5 rounded bg-black/15" />
          <span className="mt-auto truncate text-[0.6rem] font-semibold">notes.pdf</span>
        </m.div>
      </m.div>

      {/* the setting */}
      {/* (only the slider fades while it waits; text stays at full strength so it stays readable) */}
      <div className="mt-4 rounded-2xl bg-muted/70 p-3 sm:p-4">
        <div className="flex items-center justify-between text-sm font-medium">
          <span>Picture quality</span>
          <m.span className="font-mono tabular-nums">{qualityText}</m.span>
        </div>
        <m.div className="relative mt-3 h-2 rounded-full bg-border" style={{ opacity: settingsOpacity }}>
          <m.span className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-primary shadow" style={{ left: knob }} />
        </m.div>
      </div>

      {/* processing, then the result */}
      <div className="mt-4 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-border">
          <m.div className="h-full origin-left rounded-full bg-success" style={{ scaleX: bar }} />
        </div>
        <m.span className="w-16 text-right font-mono text-sm font-semibold tabular-nums">{sizeText}</m.span>
      </div>
      {/* the button waits greyed out (solid colours, readable), then lights up when the file is ready */}
      <m.div className="relative mt-4" style={{ scale: doneScale }}>
        <div className="flex h-12 items-center justify-center gap-2 rounded-full bg-muted font-semibold text-muted-foreground">
          Download notes.pdf
          <Download className="size-4" />
        </div>
        <m.div
          className="absolute inset-0 flex items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground"
          style={{ opacity: doneOpacity }}
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <m.path d="M5 12.5l4.5 4.5L19 7.5" style={{ pathLength: tick }} />
          </svg>
          Download notes.pdf
          <Download className="size-4" />
        </m.div>
      </m.div>
    </div>
  )
}
