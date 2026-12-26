"use client"

import { useId, useState } from "react"
import { AnimatePresence, m } from "motion/react"
import { cn } from "cn"
import { ToolCard } from "@/components/tools/tool-card"
import { riseDelay } from "@/lib/motion"
import { toolsInCategory, type CategoryId } from "@/lib/tools"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"

type Filter = "all" | "browser" | "server"

/**
 * The category's tools with a filter for where the file goes. The highlight slides to the chosen
 * chip, and cards that leave or come back move into place instead of jumping. The filter is only
 * shown when the category has both kinds of tool.
 */
export function CategoryTools({ id }: { id: CategoryId }) {
  const all = toolsInCategory(id)
  const [filter, setFilter] = useState<Filter>("all")
  // the CSS entrance runs on first load only; after the first filter change Motion animates cards
  const [touched, setTouched] = useState(false)
  const reduced = useReducedMotionSafe()
  const pillId = useId()

  const onDevice = all.filter((t) => t.runsOn === "browser").length
  const onServer = all.length - onDevice
  const showFilter = onDevice > 0 && onServer > 0
  const list = filter === "all" ? all : all.filter((t) => t.runsOn === filter)

  const options: { value: Filter; label: string; count: number }[] = [
    { value: "all", label: "All", count: all.length },
    { value: "browser", label: "On your device", count: onDevice },
    { value: "server", label: "Uses our server", count: onServer },
  ]

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="title text-2xl sm:text-3xl">Pick a tool</h2>
        {showFilter && (
          <div role="group" aria-label="Show tools" className="flex flex-wrap gap-1 rounded-full border bg-card p-1">
            {options.map((option) => {
              const active = filter === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setTouched(true)
                    setFilter(option.value)
                  }}
                  className={cn(
                    "pressable relative flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
                    active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {active && (
                    <m.span
                      layoutId={pillId}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-primary"
                      transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span className="relative">{option.label}</span>
                  <span className="relative text-xs tabular-nums">{option.count}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {filter === "all" ? `Showing all ${list.length} tools` : `Showing ${list.length} tools that ${filter === "browser" ? "work on your device" : "use our server"}`}
      </p>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {list.map((tool, i) => (
            <m.li
              key={tool.slug}
              layout={!reduced}
              initial={reduced ? false : { opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.94, transition: { duration: 0.18 } }}
              transition={{ type: "spring", stiffness: 380, damping: 32, delay: reduced ? 0 : Math.min(i, 8) * 0.03 }}
              className={touched ? undefined : "rise"}
              style={touched ? undefined : riseDelay(120 + i * 45)}
            >
              <ToolCard tool={tool} />
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  )
}
