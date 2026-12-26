"use client"

import { useRef } from "react"
import Link from "next/link"

/**
 * A link card with a soft light that follows the mouse (the `spotlight` utility in globals.css draws
 * it). Only the hovered card is written to, once per animation frame, and only for a mouse: touch
 * and pen never move it, and the light itself only shows on devices that can hover with a fine pointer.
 */
export function SpotlightLink({ onPointerMove, onPointerLeave, ...props }: React.ComponentProps<typeof Link>) {
  const frame = useRef(0)
  return (
    <Link
      {...props}
      onPointerMove={(event) => {
        onPointerMove?.(event)
        if (event.pointerType !== "mouse") return
        const card = event.currentTarget
        const { clientX, clientY } = event
        cancelAnimationFrame(frame.current)
        frame.current = requestAnimationFrame(() => {
          const box = card.getBoundingClientRect()
          card.style.setProperty("--spot-x", `${(clientX - box.left).toFixed(1)}px`)
          card.style.setProperty("--spot-y", `${(clientY - box.top).toFixed(1)}px`)
        })
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event)
        cancelAnimationFrame(frame.current)
      }}
    />
  )
}
