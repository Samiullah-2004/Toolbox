"use client"

import { m, useScroll, useSpring, type MotionValue } from "motion/react"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"

/** A 2px ink-3 line that grows from the left to `progress` (0 to 1). Only its transform changes. */
function Line({ progress }: { progress: MotionValue<number> }) {
  return <m.div className="absolute inset-x-0 top-0 h-0.5 origin-left bg-ink-3" style={{ scaleX: progress }} />
}

/** Overdamped (damping ratio about 1.9), so the line trails the scroll a little and never overshoots */
function SmoothLine({ progress }: { progress: MotionValue<number> }) {
  const smooth = useSpring(progress, { stiffness: 260, damping: 36, mass: 0.35, restDelta: 0.0005 })
  return <Line progress={smooth} />
}

/**
 * The 4px band at the very top of the header doubles as a reading-progress bar, like the scale bar
 * on a drawing: a thin line runs out from the left as the page is read. In full mode it trails the
 * scroll on a soft spring; in calm mode it follows the scroll exactly (the person's own scrolling
 * drives it, so it is not motion they did not ask for). The band keeps its 4px either way, because the
 * sticky offsets depend on the 69px header.
 */
export function ReadingProgress() {
  const { scrollYProgress } = useScroll()
  const calm = useReducedMotionSafe()
  return (
    <div aria-hidden="true" className="pointer-events-none relative h-1 overflow-hidden">
      {calm ? <Line progress={scrollYProgress} /> : <SmoothLine progress={scrollYProgress} />}
    </div>
  )
}
