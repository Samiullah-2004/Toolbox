"use client"

import { useRef } from "react"
import { m, useScroll, useTransform } from "motion/react"
import { cn } from "cn"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"

/**
 * The hero drifts up, shrinks a little and fades as the page scrolls past it, so the next section
 * seems to slide over it. In calm mode it stays still: no scroll-linked style at all, and CSS holds
 * it at full size even before the switch is read (the server and hydration render "full").
 */
export function HeroExit({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionSafe()
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] })
  const y = useTransform(scrollYProgress, [0, 1], [0, -80])
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.92])
  const opacity = useTransform(scrollYProgress, [0, 0.9], [1, 0.2])

  return (
    <m.div
      ref={ref}
      className={cn("origin-top motion-reduce:transform-none! motion-reduce:opacity-100!", className)}
      style={reduced ? undefined : { y, scale, opacity }}
    >
      {children}
    </m.div>
  )
}
