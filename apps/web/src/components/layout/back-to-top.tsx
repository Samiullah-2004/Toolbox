"use client"

import { AnimatePresence, m, useAnimate, useScroll } from "motion/react"
import { ArrowUp } from "lucide-react"
import { useScrolledPast } from "@/hooks/use-scrolled-past"
import { prefersReducedMotion } from "@/lib/motion"

/**
 * Appears after the user has scrolled down a long page. A ring around it fills as the page is read
 * (it follows the person's own scrolling, so it stays in calm mode). On click the arrow shoots up
 * and comes back from below; calm mode skips that and jumps straight to the top.
 */
export function BackToTop() {
  const visible = useScrolledPast(900)
  const { scrollYProgress } = useScroll()
  const [arrow, animateArrow] = useAnimate<HTMLSpanElement>()

  const goUp = () => {
    const calm = prefersReducedMotion()
    if (!calm && arrow.current) {
      animateArrow(
        arrow.current,
        { y: [0, -18, 18, 0], opacity: [1, 0, 0, 1] },
        { duration: 0.55, times: [0, 0.38, 0.39, 1], ease: [0.23, 1, 0.32, 1] }
      )
    }
    window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" })
  }

  return (
    <AnimatePresence>
      {visible && (
        <m.button
          type="button"
          aria-label="Back to top"
          data-back-to-top
          onClick={goUp}
          initial={{ opacity: 0, y: 16, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.8 }}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.9 }}
          className="fixed right-4 bottom-4 z-40 flex size-11 items-center justify-center overflow-hidden rounded-full border bg-card text-foreground shadow-lg shadow-foreground/10 sm:right-6 sm:bottom-6"
        >
          {/* how far down the page you are */}
          <svg aria-hidden="true" viewBox="0 0 42 42" className="pointer-events-none absolute inset-0 size-full -rotate-90 text-primary">
            <m.circle
              cx="21"
              cy="21"
              r="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              style={{ pathLength: scrollYProgress }}
            />
          </svg>
          <span ref={arrow} aria-hidden="true" className="grid place-items-center">
            <ArrowUp className="size-5" />
          </span>
        </m.button>
      )}
    </AnimatePresence>
  )
}
