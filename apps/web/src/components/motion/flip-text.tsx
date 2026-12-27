"use client"

import { AnimatePresence, m } from "motion/react"
import { cn } from "cn"

const flip = {
  initial: { y: "-65%", opacity: 0 },
  animate: { y: "0%", opacity: 1 },
  exit: { y: "65%", opacity: 0 },
  // critically damped: each character lands in place without bouncing past it
  transition: { type: "spring", visualDuration: 0.25, bounce: 0, opacity: { duration: 0.16 } },
} as const

/**
 * Text whose characters flip like a station board when they change (a timer, a percentage).
 * Screen readers get the plain text once; the flipping pieces are hidden from them.
 * Calm mode: Motion drops the movement, so the characters cross-fade.
 */
export function FlipText({ text, className }: { text: string; className?: string }) {
  const chars = Array.from(text)
  return (
    <span className={cn("inline-flex", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex">
        {chars.map((char, i) => (
          // keyed from the right, so "9:59" -> "10:00" keeps the seconds in their places
          <span key={chars.length - i} className="relative inline-block overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <m.span key={char} {...flip} className="inline-block whitespace-pre">
                {char}
              </m.span>
            </AnimatePresence>
          </span>
        ))}
      </span>
    </span>
  )
}
