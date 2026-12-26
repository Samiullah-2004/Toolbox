"use client"

import Link from "next/link"
import { AnimatePresence, m, type Variants } from "motion/react"
import { History, X } from "lucide-react"
import { ToolIcon } from "@/components/tools/tool-icon"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"
import { forgetRecentTools, useRecentTools } from "@/lib/recent-tools"
import { getTool } from "@/lib/tools"

const EASE_OUT = [0.23, 1, 0.32, 1] as const

const list: Variants = {
  hidden: {},
  shown: { transition: { delayChildren: 0.12, staggerChildren: 0.06 } },
}
const chip: Variants = {
  hidden: { opacity: 0, y: 10, scale: 0.92 },
  shown: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 480, damping: 30, opacity: { duration: 0.25, ease: EASE_OUT } } },
}

/**
 * Tools this device used before, so a returning visitor can jump straight back in. Hidden when empty.
 * The chips pop in one after another; Clear folds the whole box away (calm mode: it fades, then the
 * space closes at once).
 */
export function RecentTools() {
  const recent = useRecentTools()
  const calm = useReducedMotionSafe()

  return (
    <AnimatePresence>
      {recent.length > 0 && (
        <m.div
          key="recent"
          className="mt-8 overflow-hidden"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          // Folding away answers the Clear press, so the page below moves only because the person asked
          exit={
            calm
              ? { opacity: 0, transition: { duration: 0.2 } }
              : { opacity: 0, height: 0, marginTop: 0, transition: { duration: 0.32, ease: EASE_OUT, opacity: { duration: 0.18 } } }
          }
          transition={{ duration: 0.4, ease: EASE_OUT }}
        >
          <section aria-labelledby="recent-title" className="rounded-3xl border bg-card/60 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 id="recent-title" className="flex items-center gap-2 font-sans text-sm font-semibold tracking-normal">
                <History className="size-4 text-muted-foreground" aria-hidden="true" />
                Recently used on this device
              </h2>
              <m.button
                type="button"
                onClick={() => {
                  // this whole section disappears, so hand keyboard focus to the first category first
                  document.querySelector<HTMLElement>('main a[href^="/category/"]')?.focus()
                  forgetRecentTools()
                }}
                whileTap={{ scale: 0.92 }}
                className="group inline-flex h-11 items-center gap-1 rounded-lg px-3 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X
                  className="size-3.5 transition-transform duration-300 ease-[var(--ease-out)] motion-safe:group-hover:rotate-90"
                  aria-hidden="true"
                />
                Clear
              </m.button>
            </div>
            <m.ul className="mt-3 flex flex-wrap gap-2" variants={list} initial="hidden" animate="shown">
              {recent.map((slug) => {
                const tool = getTool(slug)!
                return (
                  <m.li key={slug} variants={chip}>
                    <Link
                      href={`/tools/${slug}`}
                      className="flex min-h-11 items-center gap-2.5 rounded-xl border bg-background py-1.5 pr-4 pl-1.5 text-sm font-medium transition-[translate,border-color] hover:border-primary/50 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0"
                    >
                      <ToolIcon icon={tool.icon} category={tool.category} size="sm" />
                      {tool.name}
                    </Link>
                  </m.li>
                )
              })}
            </m.ul>
          </section>
        </m.div>
      )}
    </AnimatePresence>
  )
}
