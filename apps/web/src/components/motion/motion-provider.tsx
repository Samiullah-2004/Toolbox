"use client"

import { useLayoutEffect } from "react"
import { domMax, LazyMotion, MotionConfig } from "motion/react"
import { useMotionMode } from "@/hooks/use-reduced-motion-safe"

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
  const mode = useMotionMode()
  useLayoutEffect(() => {
    document.documentElement.classList.add("motion-ready")
  }, [])

  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion={mode === "calm" ? "always" : "never"} transition={{ type: "spring", stiffness: 380, damping: 30 }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  )
}
