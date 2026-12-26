"use client"

import { cn } from "cn"
import { useReveal } from "@/components/motion/reveal"

/**
 * A stroke of marigold paint under a heading that paints itself, left to right, the first time it
 * scrolls into view (styles/motion-landing.css). Calm mode: it fades in. Without JavaScript it is
 * simply there. Decoration only.
 */
export function BrushStroke({ className }: { className?: string }) {
  const ref = useReveal<HTMLSpanElement>()
  return (
    <span ref={ref} aria-hidden="true" className={cn("lm-brush pointer-events-none block w-36 sm:w-48", className)}>
      <svg viewBox="0 0 200 22" fill="none" className="block h-auto w-full overflow-visible">
        <path
          d="M5 14 C 38 6, 84 4, 122 8 S 178 15, 195 7"
          pathLength={1}
          stroke="var(--marigold)"
          strokeWidth={7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M34 19 C 72 15, 118 15, 158 17"
          pathLength={1}
          stroke="var(--marigold)"
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.7}
          style={{ "--delay": "650ms" } as React.CSSProperties}
        />
      </svg>
    </span>
  )
}
