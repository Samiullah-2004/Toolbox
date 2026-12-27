"use client"

import { useSyncExternalStore } from "react"

/**
 * Whether the hero is showing the visitor's own file ("your-file mode"). The hero sets it; other parts
 * of the landing page read it (for example to change a caption). Nothing is stored: a reload resets it.
 */
let opened = false
const listeners = new Set<() => void>()

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

const get = () => opened
const getServer = () => false

export function setHeroFileOpened(v: boolean): void {
  if (opened === v) return
  opened = v
  for (const l of listeners) l()
}

export function useHeroFileOpened(): boolean {
  return useSyncExternalStore(subscribe, get, getServer)
}
