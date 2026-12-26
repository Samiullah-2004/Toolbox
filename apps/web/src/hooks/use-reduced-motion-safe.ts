"use client"

import { useSyncExternalStore } from "react"

const QUERY = "(prefers-reduced-motion: reduce)"

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(QUERY)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

/**
 * True when the person has asked their device for less motion. Unlike Motion's useReducedMotion(),
 * it is false on the server AND during hydration, then switches to the real value straight after,
 * so a component may render a different tree for reduced motion without a hydration mismatch.
 * It also follows the setting if it changes while the page is open.
 */
export function useReducedMotionSafe() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false
  )
}
