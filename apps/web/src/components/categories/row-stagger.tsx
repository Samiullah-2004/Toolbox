"use client"

import { m } from "motion/react"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"
import { useHydrated } from "@/components/categories/use-hydrated"

/**
 * A list row that settles in (opacity and 8px) when its list mounts after hydration, 30ms after the
 * row before it, capped at 180ms (amendment A2.4). The server's HTML and the first hydrated paint
 * are left exactly as they are, and calm mode never moves.
 */
export function StaggerRow({ index, className, children }: { index: number; className?: string; children: React.ReactNode }) {
  const hydrated = useHydrated()
  const calm = useReducedMotionSafe()
  const enter = hydrated && !calm
  return (
    <m.li
      className={className}
      initial={enter ? { opacity: 0, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", visualDuration: 0.35, bounce: 0, delay: Math.min(index * 0.03, 0.18) }}
    >
      {children}
    </m.li>
  )
}
