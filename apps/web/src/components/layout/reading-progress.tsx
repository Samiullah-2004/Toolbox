"use client"

import { m, useScroll, useSpring, useTransform, type MotionValue } from "motion/react"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"

/** Reveals the bright ribbon from the left up to `progress` (0 to 1), so the paint pattern never stretches */
function Fill({ progress }: { progress: MotionValue<number> }) {
  const clipPath = useTransform(progress, (value) => `inset(0 ${(1 - Math.min(1, Math.max(0, value))) * 100}% 0 0)`)
  return <m.div className="truck-stripe absolute inset-0" style={{ clipPath }} />
}

function SmoothFill({ progress }: { progress: MotionValue<number> }) {
  const smooth = useSpring(progress, { stiffness: 260, damping: 36, mass: 0.35, restDelta: 0.0005 })
  return <Fill progress={smooth} />
}

/**
 * The truck-paint stripe under the header doubles as a reading-progress bar: a faint ribbon runs the
 * full width, and the bright one fills from the left as the page scrolls. In full mode it trails
 * the scroll on a soft spring; in calm mode it follows the scroll exactly (the person's own scrolling
 * drives it, so it is not motion they did not ask for). 4px tall, like the plain stripe it replaces.
 */
export function ReadingProgress() {
  const { scrollYProgress } = useScroll()
  const calm = useReducedMotionSafe()
  return (
    <div aria-hidden="true" className="pointer-events-none relative h-1 overflow-hidden">
      <div className="truck-stripe absolute inset-0 opacity-30" />
      {calm ? <Fill progress={scrollYProgress} /> : <SmoothFill progress={scrollYProgress} />}
    </div>
  )
}
