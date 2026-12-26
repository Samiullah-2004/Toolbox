"use client"

import { useRef } from "react"
import Link from "next/link"
import { m, useScroll, useTransform } from "motion/react"
import { categories } from "@/lib/tools"
import { icons } from "@/lib/icons"

/**
 * The last screen: one poster question, growing to full size as it scrolls in, and the six kinds of
 * file as big paint blocks under it. The page ends on the same single decision it started with.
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
        <p lang="ur" dir="rtl" className="urdu mt-8 text-center text-2xl text-muted-foreground sm:text-3xl">
          کون سی فائل ہے؟
        </p>

        <ul className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {categories.map((category) => {
            const Icon = icons[category.icon]
            return (
              <li key={category.id}>
                <Link
                  href={`/category/${category.id}`}
                  transitionTypes={["nav-forward"]}
                  className="pressable chamak group flex h-full min-h-28 flex-col justify-between gap-6 rounded-[1.4rem] p-4 text-[#0a0b1a] ring-1 ring-black/10 hover:-translate-y-1 sm:min-h-36 sm:p-5 dark:ring-0"
                  style={{ background: `var(--fill-${category.id})` }}
                >
                  <Icon className="size-7 transition-transform duration-300 ease-[var(--ease-spring)] group-hover:scale-110 group-hover:-rotate-6" aria-hidden="true" />
                  <span className="title text-lg leading-tight sm:text-xl">{category.name}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
