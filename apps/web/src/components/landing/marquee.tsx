"use client"

import { useRef, useState } from "react"
import {
  m,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  type MotionValue,
} from "motion/react"
import { Pause, Play } from "lucide-react"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"
import { tools, type Tool } from "@/lib/tools"

const half = Math.ceil(tools.length / 2)
const rows = [tools.slice(0, half), tools.slice(half)]

/** Keeps a value inside [min, max), wrapping around (for an endless row) */
const wrap = (min: number, max: number, v: number) => {
  const range = max - min
  return ((((v - min) % range) + range) % range) + min
}

/**
 * Two rows of tool names at poster size, sliding in opposite directions. Scrolling speeds them up
 * and scrolling up turns them around, so the page answers the hand that moves it. It stops off
 * screen, with the Pause button (WCAG 2.2.2), while the mouse is on the names, and stands still for
 * reduced motion. A name under the mouse takes its category's colour and grows a little (calm mode:
 * colour only). The names are not links: moving targets are hard to hit.
 */
export function Marquee() {
  const ref = useRef<HTMLElement>(null)
  const reduced = useReducedMotionSafe()
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const visible = useInView(ref)
  const { scrollY } = useScroll()
  const speed = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 400 })
  const boost = useTransform(speed, [-2000, 0, 2000], [-5, 0, 5], { clamp: false })

  const still = reduced || paused || hovered || !visible

  return (
    <section ref={ref} aria-label="All the tools in Toolbox" className="relative overflow-hidden border-y py-8 sm:py-10">
      <div
        className="space-y-1 sm:space-y-2"
        // the rows wait while the mouse is on them, so a name can be read (and its hover seen)
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setHovered(true)
        }}
        onPointerLeave={() => setHovered(false)}
      >
        <Row items={rows[0]} direction={-1} boost={boost} still={still} />
        <Row items={rows[1]} direction={1} boost={boost} still={still} outline />
      </div>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        // one fixed name; "pressed" says whether it is paused
        aria-label="Pause the moving list"
        aria-pressed={paused}
        className="pressable absolute right-3 bottom-3 flex size-10 items-center justify-center rounded-full border bg-background text-muted-foreground hover:text-foreground motion-reduce:hidden sm:right-5"
      >
        {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
      </button>
    </section>
  )
}

function Row({ items, direction, boost, still, outline }: { items: Tool[]; direction: 1 | -1; boost: MotionValue<number>; still: boolean; outline?: boolean }) {
  const base = useMotionValue(0)
  const x = useTransform(base, (v) => `${wrap(-50, 0, v)}%`)
  const lastDirection = useRef<1 | -1>(direction)

  useAnimationFrame((_, delta) => {
    if (still) return
    const b = boost.get()
    // scrolling up reverses the row; scrolling fast speeds it up
    if (b < -0.05) lastDirection.current = (-direction as 1 | -1)
    else if (b > 0.05) lastDirection.current = direction
    const move = lastDirection.current * 1.6 * (delta / 1000) * (1 + Math.abs(b))
    base.set(base.get() + move)
  })

  return (
    // with reduced motion the row becomes a still, wrapped list of every name (CSS, so it is right
    // from the first paint, before any script runs)
    <div className="flex overflow-hidden whitespace-nowrap select-none motion-reduce:whitespace-normal">
      <m.ul
        className="flex shrink-0 gap-8 py-1 pr-8 motion-reduce:w-full motion-reduce:shrink motion-reduce:transform-none! motion-reduce:flex-wrap motion-reduce:gap-x-6 motion-reduce:gap-y-1 motion-reduce:px-4 sm:motion-reduce:px-8"
        style={{ x }}
      >
        {[...items, ...items].map((tool, i) => (
          <li
            key={i}
            aria-hidden={i >= items.length || undefined}
            data-outline={outline || undefined}
            // lm-marquee-item: the hover colour and growth (motion-landing.css)
            className={`lm-marquee-item title flex items-center gap-8 text-4xl sm:text-6xl motion-reduce:gap-6 motion-reduce:text-2xl sm:motion-reduce:text-4xl ${outline ? "text-transparent [-webkit-text-stroke:1.5px_var(--muted-foreground)]" : ""} ${i >= items.length ? "motion-reduce:hidden" : ""}`}
            style={{ "--lm-hover": `var(--cat-${tool.category})` } as React.CSSProperties}
          >
            {tool.name}
            <span className="size-3 shrink-0 rounded-full bg-primary sm:size-4" aria-hidden="true" />
          </li>
        ))}
      </m.ul>
    </div>
  )
}
