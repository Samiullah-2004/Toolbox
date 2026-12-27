"use client"

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react"
import { domMax, LazyMotion, MotionConfig, visualElementStore } from "motion/react"
import { currentMotionMode, subscribeMotion, type MotionMode } from "@/lib/motion-pref"

/**
 * The mode Motion should use. Unlike useMotionMode(), the browser reads the real mode even while
 * hydrating: MotionConfig renders no HTML, so this cannot cause a hydration mismatch, and every
 * element that mounts during hydration starts with the right reduced-motion setting.
 */
function useConfigMode(): MotionMode {
  return useSyncExternalStore(subscribeMotion, currentMotionMode, currentMotionMode)
}

/**
 * Motion copies `reducedMotion` into each element once, when it mounts. When the switch changes
 * mid-visit, update the elements already on the page too, so nothing keeps moving in calm mode
 * (and nothing stays still in full mode) without remounting the page and losing the user's work.
 */
function applyToMountedElements(mode: MotionMode) {
  const config = mode === "calm" ? "always" : "never"
  for (const node of document.querySelectorAll("*")) {
    const element = visualElementStore.get(node) as { reducedMotionConfig?: string; shouldReduceMotion?: boolean | null } | undefined
    if (!element) continue
    element.reducedMotionConfig = config
    element.shouldReduceMotion = mode === "calm"
  }
}

/**
 * The default for every m.* animation and layout move: a critically damped spring that settles in
 * about 350 ms and never overshoots. (The only bounce in the site is a drag release, set where it
 * happens.) Module scope, so MotionConfig gets the same object on every render.
 */
const DEFAULT_TRANSITION = { type: "spring", visualDuration: 0.35, bounce: 0 } as const

/**
 * One place for motion settings:
 * - LazyMotion loads only the animation features we use (layout + gestures), and `strict`
 *   makes sure every animated element uses the lightweight `m` components.
 * - The site's Motion switch (lib/motion-pref.ts) decides: in calm mode Motion keeps fades and
 *   colour changes but drops movement ("always" reduces transforms and layout animations); in
 *   full mode everything moves, whatever the device setting says, because the person chose it.
 * - `motion-ready` on <html> marks that JavaScript is running (CSS no longer hides anything
 *   waiting for it; a few old effects still key off the class).
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const mode = useConfigMode()
  const applied = useRef(mode)

  useLayoutEffect(() => {
    document.documentElement.classList.add("motion-ready")
  }, [])

  // Remember whether the last input was a key or a pointer, on <html data-input>, so a menu or dialog
  // opened from the keyboard appears at once instead of animating (motion-chrome.css). Modifier keys
  // alone (Shift, Ctrl) and Tab inside a pointer session still count: any key means the keyboard.
  useEffect(() => {
    const root = document.documentElement
    const mark = (input: "keyboard" | "pointer") => () => {
      if (root.dataset.input === input) return
      // An open panel keeps the way it was opened: changing it now would replay its opening animation
      if (document.querySelector(":is([role=dialog], [role=menu])[data-state=open]")) return
      root.dataset.input = input
    }
    const onKey = mark("keyboard")
    const onPointer = mark("pointer")
    window.addEventListener("keydown", onKey, true)
    window.addEventListener("pointerdown", onPointer, true)
    return () => {
      window.removeEventListener("keydown", onKey, true)
      window.removeEventListener("pointerdown", onPointer, true)
    }
  }, [])

  useEffect(() => {
    if (applied.current === mode) return
    applied.current = mode
    applyToMountedElements(mode)
  }, [mode])

  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion={mode === "calm" ? "always" : "never"} transition={DEFAULT_TRANSITION}>
        {children}
      </MotionConfig>
    </LazyMotion>
  )
}
