"use client"

import { useSyncExternalStore } from "react"
import { m, useMotionValue, useSpring } from "motion/react"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"

const FINE_POINTER = "(hover: hover) and (pointer: fine)"

function useFinePointer() {
  return useSyncExternalStore(
    (listener) => {
      const query = matchMedia(FINE_POINTER)
      query.addEventListener("change", listener)
      return () => query.removeEventListener("change", listener)
    },
    () => matchMedia(FINE_POINTER).matches,
    () => false
  )
}

/**
 * The main button leans a few pixels towards the mouse, which draws the eye to the one action
 * that matters. Only with a mouse and when motion is allowed; on phones it is a normal button.
 */
export function Magnetic({ children, className, strength = 0.22 }: { children: React.ReactNode; className?: string; strength?: number }) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const springX = useSpring(x, { stiffness: 300, damping: 20 })
  const springY = useSpring(y, { stiffness: 300, damping: 20 })
  const fine = useFinePointer()
  const reduced = useReducedMotionSafe()
  const active = fine && !reduced

  return (
    <m.div
      className={className}
      style={active ? { x: springX, y: springY } : undefined}
      onPointerMove={(event) => {
        if (!active) return
        const box = event.currentTarget.getBoundingClientRect()
        const limit = 10
        x.set(Math.max(-limit, Math.min(limit, (event.clientX - (box.left + box.width / 2)) * strength)))
        y.set(Math.max(-limit, Math.min(limit, (event.clientY - (box.top + box.height / 2)) * strength)))
      }}
      onPointerLeave={() => {
        x.set(0)
        y.set(0)
      }}
    >
      {children}
    </m.div>
  )
}
