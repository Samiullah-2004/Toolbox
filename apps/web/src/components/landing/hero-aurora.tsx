"use client"

import { useEffect, useRef } from "react"

/**
 * Soft blobs of truck paint drifting slowly behind the hero (styles/motion-landing.css). Decoration
 * only: hidden from screen readers, never in the way of the pointer, paused while off screen and
 * still in calm mode.
 */
export function HeroAurora() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => {
      el.toggleAttribute("data-paused", !entry.isIntersecting)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} aria-hidden="true" className="lm-aurora">
      <span className="lm-blob lm-blob-a" />
      <span className="lm-blob lm-blob-b" />
      <span className="lm-blob lm-blob-c" />
    </div>
  )
}
