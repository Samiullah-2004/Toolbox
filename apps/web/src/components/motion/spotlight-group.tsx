"use client"

import { useRef } from "react"

/**
 * Lets every `.spotlight` card inside follow the pointer with a soft light. One listener for the
 * whole group, written once per animation frame. Touch screens never fire hover, so nothing runs there.
 */
export function SpotlightGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  const frame = useRef(0)
  return (
    <div
      className={className}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return
        const card = (event.target as HTMLElement).closest<HTMLElement>(".spotlight")
        if (!card) return
        const { clientX, clientY } = event
        cancelAnimationFrame(frame.current)
        frame.current = requestAnimationFrame(() => {
          const box = card.getBoundingClientRect()
          card.style.setProperty("--spot-x", `${clientX - box.left}px`)
          card.style.setProperty("--spot-y", `${clientY - box.top}px`)
        })
      }}
    >
      {children}
    </div>
  )
}
