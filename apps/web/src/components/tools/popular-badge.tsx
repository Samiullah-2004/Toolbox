"use client"

import { useRef, useState } from "react"
import { useInView } from "motion/react"
import { cn } from "cn"

/**
 * The "Popular" label on a tool card. A band of light (chamak-patti) sweeps across it once, the
 * first time the card comes into view, and again each time the card is hovered (tm-badge-sweep in
 * motion-tools.css). Calm mode stops the sweep (the calm rule in globals.css).
 */
export function PopularBadge() {
  const ref = useRef<HTMLSpanElement>(null)
  const seen = useInView(ref, { once: true, margin: "0px 0px -40px 0px" })
  // after the first sweep the one-off class goes, so hovering the card can play the sweep again
  const [swept, setSwept] = useState(false)
  return (
    <span
      ref={ref}
      className={cn("chamak tm-badge-sweep rounded-full bg-marigold px-2.5 py-1 text-[#0a0b1a]", seen && !swept && "chamak-once")}
      style={{ "--chamak-delay": "0.35s" } as React.CSSProperties}
      onAnimationEnd={(event) => {
        if (event.animationName === "chamak") setSwept(true)
      }}
    >
      Popular
    </span>
  )
}
