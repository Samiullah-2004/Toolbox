"use client"

import { useSyncExternalStore } from "react"

const subscribe = () => () => {}

/**
 * False on the server and while the page hydrates, true afterwards (and straight away for anything
 * that mounts later, such as a page opened by a client-side link). Entrances gate on it, so the
 * server's HTML is always fully visible and never waits for JavaScript.
 */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  )
}
