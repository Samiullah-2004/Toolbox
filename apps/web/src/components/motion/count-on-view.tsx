"use client"

import { useEffect, useRef } from "react"
import { animate, useInView } from "motion/react"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"

const format = (prefix: string, value: number) => `${prefix}${Math.round(value).toLocaleString("en-US")}`

/**
 * A number that runs from `from` to `to` (up or down) the first time it scrolls into view, for
 * example a price falling to "Rs 0". The HTML holds the final value, so it is right without
 * JavaScript and in calm mode; the text is written straight into the element (no re-render per frame).
 */
export function CountOnView({
  from,
  to,
  prefix = "",
  duration = 1.3,
  delay = 0.3,
  className,
}: {
  from: number
  to: number
  /** text before the number, such as "Rs " */
  prefix?: string
  /** seconds */
  duration?: number
  /** seconds */
  delay?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: "0px 0px -40px 0px" })
  const reduced = useReducedMotionSafe()

  useEffect(() => {
    const node = ref.current
    if (!inView || !node || reduced) return
    node.textContent = format(prefix, from)
    const controls = animate(from, to, {
      duration,
      delay,
      ease: [0.23, 1, 0.32, 1],
      onUpdate: (value) => {
        node.textContent = format(prefix, value)
      },
    })
    return () => {
      controls.stop()
      node.textContent = format(prefix, to)
    }
  }, [inView, reduced, from, to, prefix, duration, delay])

  return (
    <span ref={ref} className={className}>
      {format(prefix, to)}
    </span>
  )
}
