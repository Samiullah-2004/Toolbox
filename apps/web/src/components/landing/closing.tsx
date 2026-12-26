"use client"

import { useRef } from "react"
import Link from "next/link"
import { m, useScroll, useTransform } from "motion/react"
import { categories } from "@/lib/tools"
import { icons } from "@/lib/icons"
import { SpringStagger } from "@/components/motion/spring-stagger"

/**
 * The last screen: one poster question, growing to full size as it scrolls in, and the six kinds of
 * file as big paint blocks under it. The page ends on the same single decision it started with.
 * The blocks spring in one after another, each turning straight from a slight lean; with a mouse
 * a block lifts and leans when pointed at and its icon wiggles (calm mode: they fade in, and stay put).
 */
export function Closing() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] })
  const scale = useTransform(scrollYProgress, [0, 1], [0.82, 1])
  const y = useTransform(scrollYProgress, [0, 1], [36, 0])

  return (
    <section ref={ref} aria-labelledby="closing-title" className="overflow-hidden pt-16 pb-24 sm:pb-32">
      <div className="container-page">
        <m.h2
          id="closing-title"
          // reduced motion: full size and still, from the first paint (CSS beats the inline transform)
          className="display origin-bottom text-center text-[clamp(3rem,13vw,11rem)] leading-[0.86] motion-reduce:transform-none!"
          style={{ scale, y }}
        >
          What&apos;s your file?
        </m.h2>

        <SpringStagger as="ul" y={30} scale={1} rotate={4} gap={0.07} stiffness={240} damping={18} className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {categories.map((category, i) => {
            const Icon = icons[category.icon]
            return (
              <li key={category.id}>
                <Link
                  href={`/category/${category.id}`}
                  transitionTypes={["nav-forward"]}
                  // lm-block: lifts and leans on hover (motion-landing.css), alternating left and right
                  className="lm-block pressable chamak group flex h-full min-h-28 flex-col justify-between gap-6 rounded-[1.4rem] p-4 text-[#0a0b1a] ring-1 ring-black/10 sm:min-h-36 sm:p-5 dark:ring-0"
                  style={{ background: `var(--fill-${category.id})`, "--lean": i % 2 === 0 ? "-2.5deg" : "2.5deg" } as React.CSSProperties}
                >
                  <Icon className="lm-block-icon size-7" aria-hidden="true" />
                  <span className="title text-lg leading-tight sm:text-xl">{category.name}</span>
                </Link>
              </li>
            )
          })}
        </SpringStagger>
      </div>
    </section>
  )
}
