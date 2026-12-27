"use client"

import { AnimatePresence, m, useAnimate, useScroll } from "motion/react"
import { ArrowUp } from "lucide-react"
import { useScrolledPast } from "@/hooks/use-scrolled-past"
import { prefersReducedMotion } from "@/lib/motion"

/**
 * Appears after the user has scrolled down a long page. A ring around it fills as the page is read
 * (it follows the person's own scrolling, so it stays in calm mode). On click the arrow leaves
 * upwards and comes back from below; calm mode skips that and jumps straight to the top.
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
        { y: [0, -12, 12, 0], opacity: [1, 0, 0, 1] },
        { duration: 0.42, times: [0, 0.38, 0.39, 1], ease: [0.16, 1, 0.3, 1] }
      )
    }
    // this button is about to leave: the header's home link takes the focus, where the page now is
    document.querySelector<HTMLElement>(".site-header a[href='/']")?.focus({ preventScroll: true })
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
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          whileTap={{ scale: 0.98 }}
          className="fixed right-4 bottom-4 z-40 flex size-11 items-center justify-center overflow-hidden rounded-full bg-card text-foreground shadow-float transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:bg-hover sm:right-6 sm:bottom-6"
        >
          {/* how far down the page you are: an ink ring over a hairline track */}
          <svg aria-hidden="true" viewBox="0 0 44 44" className="pointer-events-none absolute inset-0 size-full -rotate-90">
            <circle cx="22" cy="22" r="21.25" fill="none" stroke="var(--border)" strokeWidth="1.5" />
            <m.circle
              cx="22"
              cy="22"
              r="21.25"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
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
