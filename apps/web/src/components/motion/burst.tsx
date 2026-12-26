"use client"

import { m } from "motion/react"
import { cn } from "cn"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"

const PAINTS = ["pdf", "marigold", "audio", "speech", "video", "image"] as const

/**
 * A one-off burst of truck-paint confetti from the centre of its parent (which must be positioned).
 * Decoration only. Nothing is drawn for people who ask for less motion.
 */
export function Burst({ count = 14, distance = 90, className }: { count?: number; distance?: number; className?: string }) {
  const reduced = useReducedMotionSafe()
  if (reduced) return null
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute top-1/2 left-1/2", className)}>
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2
        const reach = distance * (0.7 + (i % 3) * 0.18)
        const paint = PAINTS[i % PAINTS.length]
        return (
          <m.span
            key={i}
            className={cn("absolute -mt-1 -ml-1 size-2.5", i % 2 ? "rounded-full" : "rounded-[3px]")}
            style={{ background: paint === "marigold" ? "var(--marigold)" : `var(--fill-${paint})` }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 0.4, rotate: 0 }}
            animate={{ x: Math.cos(angle) * reach, y: Math.sin(angle) * reach + 12, opacity: 0, scale: 1.15, rotate: 140 }}
            transition={{ duration: 0.9, ease: [0.23, 1, 0.32, 1], delay: 0.08 }}
          />
        )
      })}
    </span>
  )
}
