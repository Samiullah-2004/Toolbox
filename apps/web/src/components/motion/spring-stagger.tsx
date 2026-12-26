"use client"

import { useLayoutEffect, useRef } from "react"
import { animate, type AnimationPlaybackControls } from "motion/react"
import { prefersReducedMotion } from "@/lib/motion"

/** Later items share the tenth item's delay, so a long list never keeps people waiting */
const MAX_STAGGERED = 10

/**
 * A list whose children spring into place one after another as they scroll into view. Each item is
 * watched on its own, so on a phone (one tile per row) every tile springs in as it arrives; items
 * that arrive together (one row on a wide screen) are staggered in reading order.
 *
 * The items are only hidden by JavaScript, just before it starts watching for them, so without
 * JavaScript (or before it loads) everything is simply visible. Items that are already on screen
 * when the page loads are left as they are: they were painted from the server HTML, and hiding them
 * again would flicker. In calm mode the items only fade in.
 *
 * Put hover effects on an element inside each item, not on the item itself, so the entrance (which
 * owns the item's transform) and the hover never fight.
 */
export function SpringStagger({
  children,
  className,
  as: Component = "ul",
  y = 40,
  scale = 0.95,
  rotate = 0,
  gap = 0.07,
  stiffness = 260,
  damping = 22,
}: {
  children: React.ReactNode
  className?: string
  as?: "ul" | "ol" | "div"
  /** pixels the items rise from */
  y?: number
  /** scale the items grow from */
  scale?: number
  /** degrees the items turn from, alternating left and right */
  rotate?: number
  /** seconds between items */
  gap?: number
  stiffness?: number
  damping?: number
}) {
  const ref = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const list = ref.current
    if (!list) return
    const items = Array.from(list.children).filter((el): el is HTMLElement => el instanceof HTMLElement)
    if (items.length === 0) return

    // items already on screen were painted from the server HTML, so leave them
    const onScreen = (el: HTMLElement) => {
      const box = el.getBoundingClientRect()
      return box.top < window.innerHeight && box.bottom > 0
    }
    const waiting = items.filter((el) => !onScreen(el))
    if (waiting.length === 0) return

    const calm = prefersReducedMotion()
    // alternate left and right by the item's place in the whole list
    const turn = (el: HTMLElement) => (rotate === 0 ? 0 : items.indexOf(el) % 2 === 0 ? -rotate : rotate)
    for (const el of waiting) {
      el.style.opacity = "0"
      if (!calm) el.style.transform = `translateY(${y}px) scale(${scale}) rotate(${turn(el)}deg)`
    }

    const running: AnimationPlaybackControls[] = []
    const play = (el: HTMLElement, order: number) => {
      const delay = Math.min(order, MAX_STAGGERED - 1) * gap
      // read again: the Motion switch may have changed since the items were hidden
      if (prefersReducedMotion()) {
        el.style.transform = ""
        running.push(animate(el, { opacity: [0, 1] }, { duration: 0.5, delay, ease: [0.23, 1, 0.32, 1] }))
        return
      }
      running.push(
        animate(
          el,
          { opacity: [0, 1], y: [y, 0], scale: [scale, 1], rotate: [turn(el), 0] },
          {
            type: "spring",
            stiffness,
            damping,
            delay,
            // opacity eases instead, so it never overshoots
            opacity: { type: "tween", duration: 0.4, ease: [0.23, 1, 0.32, 1], delay },
          }
        )
      )
    }

    const observer = new IntersectionObserver(
      (entries) => {
        // the items that arrived together, in reading order, one after another
        const arrived = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => entry.target as HTMLElement)
          .sort((a, b) => items.indexOf(a) - items.indexOf(b))
        for (const [order, el] of arrived.entries()) {
          observer.unobserve(el)
          play(el, order)
        }
      },
      // as in useReveal: everything above the screen counts as seen, so items the person jumped
      // past are already there when they scroll back up
      { rootMargin: "100000px 0px -12% 0px" }
    )
    for (const el of waiting) observer.observe(el)

    return () => {
      observer.disconnect()
      for (const controls of running) controls.stop()
      for (const el of waiting) {
        el.style.opacity = ""
        el.style.transform = ""
      }
    }
  }, [y, scale, rotate, gap, stiffness, damping])

  return (
    <Component ref={ref as React.Ref<never>} className={className}>
      {children}
    </Component>
  )
}
