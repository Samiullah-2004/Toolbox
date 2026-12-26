"use client"

import { useSyncExternalStore } from "react"
import { currentMotionMode, getMotionChoice, subscribeMotion, type MotionChoice, type MotionMode } from "@/lib/motion-pref"

/** The motion mode in effect: "full" or "calm". "full" on the server and while hydrating. */
export function useMotionMode(): MotionMode {
  return useSyncExternalStore(subscribeMotion, currentMotionMode, () => "full")
}

/** What the person chose: "full", "calm" or "system" (follow the device). */
export function useMotionChoice(): MotionChoice {
  return useSyncExternalStore(subscribeMotion, getMotionChoice, () => "system")
}

/**
 * True in calm mode: the site's Motion switch is off, or (with no choice saved) the device asks for
 * less motion. Unlike Motion's useReducedMotion(), it is false on the server AND during hydration,
 * then switches to the real value straight after, so a component may render a different tree for
 * calm mode without a hydration mismatch.
 */
export function useReducedMotionSafe() {
  return useMotionMode() === "calm"
}
