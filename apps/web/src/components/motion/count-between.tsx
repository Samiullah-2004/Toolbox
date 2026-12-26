"use client"

import { useEffect, useEffectEvent, useRef } from "react"
import { animate } from "motion/react"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"

/**
 * A number that counts from `from` to `to` once, when it first shows. The text is written straight
 * into the element (no re-render per frame); the HTML holds the final value.
 */
export function CountBetween({
  from,
  to,
  format,
  duration = 1.1,
  delay = 0.25,
  className,
}: {
  from: number
  to: number
  format: (value: number) => string
  duration?: number
  delay?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduced = useReducedMotionSafe()
  const show = useEffectEvent((value: number) => {
    if (ref.current) ref.current.textContent = format(value)
  })

  useEffect(() => {
    if (reduced) {
      show(to)
      return
    }
    show(from)
    const controls = animate(from, to, {
      duration,
      delay,
      ease: [0.23, 1, 0.32, 1],
      onUpdate: (value) => show(value),
    })
    return () => controls.stop()
  }, [from, to, duration, delay, reduced])

  return (
    <span ref={ref} className={className}>
      {format(to)}
    </span>
  )
}
