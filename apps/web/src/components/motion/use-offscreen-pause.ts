"use client"

import { useEffect, useRef } from "react"

/**
 * For elements with a looping CSS animation (give them the `tm-pausable` class): marks them
 * `data-offscreen` while they are out of view, which pauses every animation inside them, so loops
 * nobody can see don't keep the device busy. Written straight to the DOM, so it never re-renders.
 */
export function useOffscreenPause<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const element = ref.current
    if (!element || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(([entry]) => {
      element.toggleAttribute("data-offscreen", !entry.isIntersecting)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return ref
}
