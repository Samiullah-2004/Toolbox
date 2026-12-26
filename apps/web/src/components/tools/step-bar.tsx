"use client"

import { useId } from "react"
import { AnimatePresence, LayoutGroup, m } from "motion/react"
import { cn } from "cn"
import { useToolSession } from "@/components/tools/tool-session"
import type { InputMode } from "@/lib/tools"

const labels: Record<InputMode, [string, string, string]> = {
  files: ["Choose file", "Adjust", "Download"],
  text: ["Type text", "Adjust", "Download"],
  record: ["Choose", "Record", "Download"],
}

const ease = [0.23, 1, 0.32, 1] as const

/**
 * Where the person is in the task: ① choose ② adjust ③ download. The same three steps on every
 * tool (consistency), the current one highlighted and finished ones ticked (visibility of status).
 *
 * Motion: the ring around the current step slides to the next one, a circle pops as it turns
 * current or done, the tick draws itself, and the line to the next step fills from the left.
 * Calm mode keeps the colour changes and the fades; the ring and the circles stop moving.
 */
export function StepBar({ input }: { input: InputMode }) {
  const { files, text, finished } = useToolSession()
  const started = input === "files" ? files.length > 0 : input === "text" ? text.trim().length > 0 : false
  const current = finished ? 2 : started ? 1 : 0
  const group = useId()

  return (
    <LayoutGroup id={group}>
      <ol aria-label="Your progress" className="flex items-center gap-2 sm:gap-3">
        {labels[input].map((label, i) => {
          const done = i < current || (finished && i === 2)
          const active = i === current && !(finished && i === 2)
          const state = done ? "done" : active ? "active" : "todo"
          return (
            <li key={label} aria-current={active ? "step" : undefined} className={cn("flex items-center gap-2 sm:gap-3", active ? "flex-auto" : "min-w-0 flex-1")}>
              <span className="relative flex size-7 shrink-0">
                {/* the ring travels from step to step */}
                {active && (
                  <m.span
                    layoutId="step-ring"
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-1 rounded-full border-2 border-primary/45"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                {/* keyed by state, so the circle pops each time it changes (not on page load: the
                    server HTML must show it at full size) */}
                <AnimatePresence initial={false}>
                  <m.span
                    key={state}
                    initial={state === "todo" ? { opacity: 0 } : { scale: 0.55, opacity: 0.4 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                    transition={{ type: "spring", stiffness: 520, damping: 15, opacity: { duration: 0.15 } }}
                    className={cn(
                      "absolute inset-0 flex items-center justify-center rounded-full text-xs font-bold transition-colors duration-300",
                      done ? "bg-success text-white" : active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    )}
                  >
                    {done ? (
                      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <m.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.38, delay: 0.1, ease }} />
                      </svg>
                    ) : (
                      i + 1
                    )}
                    {done && <span className="sr-only">Done:</span>}
                  </m.span>
                </AnimatePresence>
              </span>
              {/* on narrow phones only the current step shows its name; screen readers hear all three */}
              <span className={cn("text-sm font-medium", active ? "shrink-0 whitespace-nowrap text-foreground" : "truncate text-muted-foreground max-sm:sr-only")}>{label}</span>
              {i < 2 && (
                <span aria-hidden="true" className="relative h-px min-w-3 flex-1 overflow-hidden bg-border">
                  <AnimatePresence initial={false}>
                    {i < current && (
                      <m.span
                        key="filled"
                        className="absolute inset-0 origin-left bg-success"
                        initial={{ scaleX: 0, opacity: 0 }}
                        animate={{ scaleX: 1, opacity: 1 }}
                        exit={{ scaleX: 0, opacity: 0, transition: { duration: 0.25, ease } }}
                        transition={{ duration: 0.55, ease, opacity: { duration: 0.2 } }}
                      />
                    )}
                  </AnimatePresence>
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </LayoutGroup>
  )
}
