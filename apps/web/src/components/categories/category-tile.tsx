"use client"

import { useEffect, useRef, useSyncExternalStore, ViewTransition } from "react"
import Link from "next/link"
import { animate, m, useInView, useMotionValue, useSpring } from "motion/react"
import { ArrowUpRight } from "lucide-react"
import { cn } from "cn"
import { CategoryScene } from "@/components/categories/category-scene"
import { categoryExamples } from "@/lib/category-styles"
import { toolsInCategory, type Category } from "@/lib/tools"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"

const subscribeFine = (cb: () => void) => {
  const query = window.matchMedia("(hover: hover) and (pointer: fine)")
  query.addEventListener("change", cb)
  return () => query.removeEventListener("change", cb)
}
const useFinePointer = () =>
  useSyncExternalStore(subscribeFine, () => window.matchMedia("(hover: hover) and (pointer: fine)").matches, () => false)

/**
 * One of the six big choices: a block of truck paint with the category's name
 * and a small scene of what its tools do. The scene plays when the tile first comes into view and
 * again on hover, focus or press. On a desktop the tile leans toward the mouse and lifts; everywhere
 * it sinks a little when pressed, and a ripple spreads from the finger (or the click). In calm mode
 * there is no tilt, lift, ripple or turning arrow.
 */
export function CategoryTile({ category, big = false, headingLevel = "h2" }: { category: Category; big?: boolean; headingLevel?: "h2" | "h3" }) {
  const ref = useRef<HTMLAnchorElement>(null)
  const reduced = useReducedMotionSafe()
  const fine = useFinePointer()
  const count = toolsInCategory(category.id).length
  const Heading = headingLevel

  const play = () => {
    const el = ref.current
    if (!el) return
    el.removeAttribute("data-play")
    void el.offsetWidth // restart the CSS animations
    el.setAttribute("data-play", "")
  }

  const inView = useInView(ref, { once: true, amount: 0.5 })
  useEffect(() => {
    if (inView) play()
  }, [inView])

  // tilt toward the pointer (desktop only, and not for reduced motion)
  const rotateX = useSpring(useMotionValue(0), { stiffness: 220, damping: 20 })
  const rotateY = useSpring(useMotionValue(0), { stiffness: 220, damping: 20 })
  const tilt = fine && !reduced
  const onPointerMove = (event: React.PointerEvent) => {
    if (!tilt) return
    const box = event.currentTarget.getBoundingClientRect()
    const px = (event.clientX - box.left) / box.width - 0.5
    const py = (event.clientY - box.top) / box.height - 0.5
    rotateY.set(px * 7)
    rotateX.set(-py * 7)
  }
  const reset = () => {
    rotateX.set(0)
    rotateY.set(0)
  }

  // a ripple of light from the press point; it removes itself when it has faded
  const ripple = (event: React.PointerEvent<HTMLAnchorElement>) => {
    if (reduced || event.button !== 0) return
    const el = event.currentTarget
    const box = el.getBoundingClientRect()
    const size = Math.max(box.width, box.height) * 0.9
    const dot = document.createElement("span")
    dot.className = "lm-ripple"
    dot.setAttribute("aria-hidden", "true")
    Object.assign(dot.style, {
      width: `${size}px`,
      height: `${size}px`,
      left: `${event.clientX - box.left - size / 2}px`,
      top: `${event.clientY - box.top - size / 2}px`,
    })
    el.appendChild(dot)
    animate(dot, { scale: [0, 2.5], opacity: [0.25, 0] }, { duration: 0.7, ease: [0.23, 1, 0.32, 1] }).then(
      () => dot.remove(),
      () => dot.remove()
    )
  }

  return (
    <div className="lm-tile-lift h-full [perspective:1000px]">
      <m.div className="h-full" style={{ rotateX, rotateY }}>
        <ViewTransition name={`category-${category.id}`} share="morph" default="none">
          <Link
            ref={ref}
            href={`/category/${category.id}`}
            transitionTypes={["nav-forward"]}
            onPointerEnter={play}
            onFocus={play}
            onPointerMove={onPointerMove}
            onPointerLeave={reset}
            onPointerDown={ripple}
            className={cn(
              "tile chamak pressable group relative flex h-full flex-col rounded-[1.75rem] p-5 text-[#0a0b1a] ring-1 ring-black/10 transition-shadow duration-300 sm:p-6 dark:ring-0",
              "hover:shadow-[0_24px_60px_-20px] hover:shadow-[color-mix(in_oklch,var(--tile)_70%,transparent)]",
              big ? "min-h-80 lg:min-h-full" : "min-h-72"
            )}
            style={{ background: `var(--fill-${category.id})`, "--tile": `var(--fill-${category.id})` } as React.CSSProperties}
          >
            <div className="flex items-start justify-between gap-3">
              <span className="rounded-full bg-[#0a0b1a] px-3 py-1 text-xs font-semibold text-white">
                {count} {count === 1 ? "tool" : "tools"}
              </span>
            </div>

            <CategoryScene id={category.id} className={cn("mx-auto my-3 w-full", big ? "h-36 sm:h-48 lg:h-64" : "h-28 sm:h-32")} />

            <div className="mt-auto flex items-end justify-between gap-4">
              <div className="min-w-0">
                <Heading className={cn("title leading-[0.95]", big ? "text-4xl sm:text-5xl" : "text-3xl")}>{category.name}</Heading>
                <p className="mt-2 text-[0.95rem] leading-snug font-medium text-[#0a0b1a]/75">{categoryExamples[category.id]}</p>
              </div>
              <span className="lm-arrow flex size-12 shrink-0 items-center justify-center rounded-full bg-[#0a0b1a] text-white motion-safe:group-hover:scale-110 motion-safe:group-hover:rotate-45 motion-safe:group-focus-visible:scale-110 motion-safe:group-focus-visible:rotate-45">
                <ArrowUpRight className="size-5" aria-hidden="true" />
              </span>
            </div>
          </Link>
        </ViewTransition>
      </m.div>
    </div>
  )
}
