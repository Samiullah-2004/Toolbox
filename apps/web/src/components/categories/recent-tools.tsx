"use client"

import Link from "next/link"
import { AnimatePresence, m, type Variants } from "motion/react"
import { X } from "lucide-react"
import { ToolIcon } from "@/components/tools/tool-icon"
import { buttonVariants } from "@/components/ui/button"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"
import { forgetRecentTools, useRecentTools } from "@/lib/recent-tools"
import { getTool } from "@/lib/tools"

const EASE_ENTER = [0.16, 1, 0.3, 1] as const

const list: Variants = {
  hidden: {},
  shown: { transition: { delayChildren: 0.08, staggerChildren: 0.03 } },
}
const chip: Variants = {
  hidden: { opacity: 0, y: 6 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE_ENTER } },
}

/**
 * Tools this device used before, so a returning visitor can jump straight back in. Hidden when empty.
 * Clear folds the row away and hands keyboard focus to the first file type (calm mode: it fades,
 * then the space closes at once).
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
          initial={calm ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          // Folding away answers the Clear press, so the page below moves only because the person asked
          exit={
            calm
              ? { opacity: 0, transition: { duration: 0.2 } }
              : { opacity: 0, height: 0, marginTop: 0, transition: { duration: 0.32, ease: EASE_ENTER, opacity: { duration: 0.16 } } }
          }
          transition={{ duration: 0.32, ease: EASE_ENTER }}
        >
          <section aria-labelledby="recent-title">
            <div className="flex items-center justify-between gap-3">
              <h2 id="recent-title" className="type-label text-muted-foreground">
                Used recently on this device
              </h2>
              <button
                type="button"
                onClick={() => {
                  // this whole section disappears, so hand keyboard focus to the first category first
                  document.querySelector<HTMLElement>('main a[href^="/category/"]')?.focus()
                  forgetRecentTools()
                }}
                className={buttonVariants({ variant: "ghost", size: "sm", className: "text-muted-foreground" })}
              >
                <X aria-hidden="true" />
                Clear
              </button>
            </div>
            <m.ul className="mt-2 flex flex-wrap gap-2" variants={list} initial={calm ? false : "hidden"} animate="shown">
              {recent.map((slug) => {
                const tool = getTool(slug)!
                return (
                  <m.li key={slug} variants={chip}>
                    <Link
                      href={`/tools/${slug}`}
                      transitionTypes={["nav-forward"]}
                      className="flex min-h-11 items-center gap-2 rounded-sm border border-input bg-background py-1.5 pr-3 pl-1.5 text-[0.9375rem] font-medium transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:bg-hover motion-safe:hover:[--tool-icon-edge:5px] motion-safe:focus-visible:[--tool-icon-edge:5px]"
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
