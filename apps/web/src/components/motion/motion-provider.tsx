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
 * One place for motion settings:
 * - LazyMotion loads only the animation features we use (layout + gestures), and `strict`
 *   makes sure every animated element uses the lightweight `m` components.
 * - The site's Motion switch (lib/motion-pref.ts) decides: in calm mode Motion keeps fades and
 *   colour changes but drops movement ("always" reduces transforms and layout animations); in
 *   full mode everything moves, whatever the device setting says, because the person chose it.
 * - `motion-ready` on <html> lets CSS scroll reveals hide content only once JavaScript is
 *   running. Child layout effects run first, so content already on screen is marked visible
 *   before this class is added, and nothing flickers.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const mode = useConfigMode()
  const applied = useRef(mode)

  useLayoutEffect(() => {
    document.documentElement.classList.add("motion-ready")
  }, [])

  useEffect(() => {
    if (applied.current === mode) return
    applied.current = mode
    applyToMountedElements(mode)
  }, [mode])

  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion={mode === "calm" ? "always" : "never"} transition={{ type: "spring", stiffness: 380, damping: 30 }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  )
}
