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

const ease = [0.16, 1, 0.3, 1] as const

/**
 * Where the person is in the task: 1 choose, 2 adjust, 3 download. The same three steps on every
 * tool (consistency), the current one marked and finished ones ticked (visibility of status).
 *
 * Drawn like a drawing's revision strip: 20px circles joined by hairlines. Current is filled ink with a
 * ring that glides from step to step (the default spring, no pop); done is ink with a tick that draws
 * itself in 200ms; a future step is a hollow circle. On phones only the current step is shown, with
 * "step n of 3"; screen readers still hear all three. Calm mode: the ring moves without the glide.
 */
export function StepBar({ input }: { input: InputMode }) {
  const { files, text, finished } = useToolSession()
  const started = input === "files" ? files.length > 0 : input === "text" ? text.trim().length > 0 : false
  const current = finished ? 2 : started ? 1 : 0
  const group = useId()

  return (
    <LayoutGroup id={group}>
      <ol aria-label="Your progress" className="flex min-h-11 items-center gap-3">
        {labels[input].map((label, i) => {
          const done = i < current || (finished && i === 2)
          const active = i === current && !(finished && i === 2)
          // phones show one step: the current one, or the last one (ticked) when the job is finished
          const onPhone = i === current
          const state = done ? "done" : active ? "active" : "todo"
          return (
            <li
              key={label}
              aria-current={active ? "step" : undefined}
              className={cn("flex min-w-0 items-center gap-2.5", i < 2 ? "flex-1" : "shrink-0", !onPhone && "max-sm:sr-only")}
            >
              <span className="relative flex size-5 shrink-0">
                {/* the ring travels from step to step */}
                {active && (
                  <m.span
                    layoutId="step-ring"
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-[3px] rounded-full border border-foreground/45"
                  />
                )}
                {/* keyed by state, so the circle cross-fades as it changes (not on page load: the
                    server HTML shows it as it is) */}
                <AnimatePresence initial={false}>
                  <m.span
                    key={state}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                    transition={{ duration: 0.14 }}
                    className={cn(
                      "type-figures absolute inset-0 flex items-center justify-center rounded-full leading-none",
                      state === "todo" ? "border-[1.5px] border-input text-muted-foreground" : "bg-foreground text-background"
                    )}
                  >
                    {done ? (
                      <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <m.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.2, ease }} />
                      </svg>
                    ) : (
                      <span aria-hidden="true">{i + 1}</span>
                    )}
                    {done && <span className="sr-only">Done:</span>}
                  </m.span>
                </AnimatePresence>
              </span>
              <span className={cn("type-label whitespace-nowrap", active ? "text-foreground" : "truncate text-muted-foreground")}>{label}</span>
              {onPhone && (
                <span aria-hidden="true" className="type-figures whitespace-nowrap text-muted-foreground sm:hidden">
                  step {i + 1} of 3
                </span>
              )}
              {i < 2 && (
                <span aria-hidden="true" className="relative h-px min-w-4 flex-1 overflow-hidden bg-border max-sm:hidden">
                  <AnimatePresence initial={false}>
                    {i < current && (
                      <m.span
                        key="filled"
                        className="absolute inset-0 origin-left bg-foreground"
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        exit={{ scaleX: 0, transition: { duration: 0.2, ease } }}
                        transition={{ duration: 0.42, ease }}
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
