"use client"

import { useEffect, useId, useState } from "react"
import { AnimatePresence, m } from "motion/react"
import { cn } from "cn"
import { setHoveredTool } from "@/components/categories/category-hover"
import { useHydrated } from "@/components/categories/use-hydrated"
import { ToolCard } from "@/components/tools/tool-card"
import { toolsInCategory, type CategoryId } from "@/lib/tools"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"

type Filter = "all" | "browser" | "server"

const SPRING = { type: "spring", visualDuration: 0.35, bounce: 0 } as const

/**
 * The category's tools with a filter for where the file goes. The highlight glides to the chosen
 * option and cards that leave or come back move into place instead of jumping. The filter shows only
 * when the category has both kinds of tool. Pointing at or focusing a row tells the header drawing
 * which layer that tool changes (category-hover.ts).
 * Rows settle in one after another when the list mounts after hydration (never on the server's
 * first paint). Calm mode: cards cross-fade quickly (0.18 s) and nothing moves.
 */
export function CategoryTools({ id }: { id: CategoryId }) {
  const all = toolsInCategory(id)
  const [filter, setFilter] = useState<Filter>("all")
  const reduced = useReducedMotionSafe()
  const hydrated = useHydrated()
  // read once, on the first render: true only when this list mounts after hydration (a client-side visit)
  const [enterOnMount] = useState(hydrated && !reduced)
  const [touched, setTouched] = useState(false)
  const pillId = useId()

  // leaving the page clears the header's hover, so the next category starts at rest
  useEffect(() => () => setHoveredTool(null), [])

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
      <h2 className="sr-only">Tools</h2>
      {showFilter && (
        <div role="group" aria-label="Show tools" className="flex w-fit max-w-full flex-wrap gap-1 rounded-md border bg-card p-1">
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
                  "pressable relative flex min-h-11 items-center gap-2 rounded-sm px-3.5 type-label transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] sm:px-4",
                  active ? "text-background" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <m.span layoutId={pillId} aria-hidden="true" className="absolute inset-0 rounded-sm bg-foreground" transition={reduced ? { duration: 0 } : SPRING} />
                )}
                <span className="relative">{option.label}</span>
                <span className="relative type-figures">{option.count}</span>
              </button>
            )
          })}
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {filter === "all" ? `Showing all ${list.length} tools` : `Showing ${list.length} tools that ${filter === "browser" ? "work on your device" : "use our server"}`}
      </p>

      <ul className={cn("hairline-grid lg:grid-cols-2", showFilter && "mt-6")}>
        <AnimatePresence mode="popLayout" initial={enterOnMount}>
          {list.map((tool, i) => (
            <m.li
              key={tool.slug}
              layout={!reduced}
              className="flex"
              initial={reduced ? { opacity: 0 } : touched ? { opacity: 0, scale: 0.98 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? { opacity: 0, transition: { duration: 0.18 } } : { opacity: 0, scale: 0.98, transition: { duration: 0.16 } }}
              transition={reduced ? { duration: 0.18, ease: "easeOut" } : { ...SPRING, delay: touched ? 0 : Math.min(i * 0.03, 0.18) }}
              onPointerEnter={() => setHoveredTool(tool.slug)}
              onPointerLeave={() => setHoveredTool(null)}
              onFocusCapture={() => setHoveredTool(tool.slug)}
              onBlurCapture={() => setHoveredTool(null)}
            >
              <ToolCard tool={tool} className="w-full" />
            </m.li>
          ))}
        </AnimatePresence>
        {/* an odd number of tools leaves one empty cell on wide screens: fill it with plain page colour */}
        {list.length % 2 === 1 && <li aria-hidden="true" className="hidden lg:block" />}
      </ul>
    </div>
  )
}
