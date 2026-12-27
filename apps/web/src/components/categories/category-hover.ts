"use client"

import { useSyncExternalStore } from "react"

/**
 * Which tool row the pointer (or keyboard focus) is on in a category's list, so the header drawing
 * can pull out the layer that tool changes. One tiny external store: the list writes, the header reads.
 */
let hovered: string | null = null
const listeners = new Set<() => void>()

export function setHoveredTool(slug: string | null) {
  if (hovered === slug) return
  hovered = slug
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The slug of the tool row being pointed at or focused, or null */
export function useHoveredTool() {
  return useSyncExternalStore(
    subscribe,
    () => hovered,
    () => null
  )
}
