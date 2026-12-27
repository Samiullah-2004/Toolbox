"use client"

import Link from "next/link"
import { m, type Variants } from "motion/react"
import { Check, Workflow, X } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { leaveChain, useChainStep } from "@/lib/jugaad-store"
import { getTool } from "@/lib/tools"

const ease = [0.16, 1, 0.3, 1] as const

// the steps come in one after another (30ms apart, no overshoot); the line before a finished step fills from the left
const list: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.03, delayChildren: 0.06 } } }
const chip: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0 },
}
const line: Variants = {
  hidden: { scaleX: 0 },
  show: { scaleX: 1, transition: { duration: 0.42, ease, delay: 0.1 } },
}

/**
 * Shown above a tool when it is a step of a chain: where you are, and what comes next.
 * Numbered 44px step chips joined by hairlines. Calm mode keeps it to fades (Motion drops the movement).
 */
export function ChainBar({ slug }: { slug: string }) {
  const step = useChainStep(slug)
  if (!step) return null
  const { chain, index } = step

  return (
    <m.nav
      aria-label="Chain steps"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-md border bg-card p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="flex min-w-0 items-center gap-2 text-[0.9375rem]">
          <Workflow className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0">
            <span className="font-semibold">Chain:</span> {chain.title}
            <span className="type-figures text-muted-foreground">
              {" "}
              &middot; step {index + 1} of {chain.steps.length}
            </span>
          </span>
        </p>
        <Button variant="ghost" size="sm" onClick={leaveChain} className="-mr-1.5 text-muted-foreground">
          <X />
          Leave this chain
        </Button>
      </div>
      <m.ol variants={list} initial="hidden" animate="show" className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1">
        {chain.steps.map((stepSlug, i) => {
          const tool = getTool(stepSlug)!
          const state = i < index ? "done" : i === index ? "current" : "next"
          const label = (
            <>
              <span
                className={cn(
                  "type-figures flex size-5 shrink-0 items-center justify-center rounded-full leading-none",
                  state === "next" ? "border-[1.5px] border-input text-muted-foreground" : "bg-foreground text-background"
                )}
                aria-hidden="true"
              >
                {state === "done" ? <Check className="size-3" strokeWidth={3} /> : i + 1}
              </span>
              {state === "done" && <span className="sr-only">Done:</span>}
              <span className="min-w-0 truncate">{tool.name}</span>
            </>
          )
          return (
            <m.li key={stepSlug} variants={chip} className="flex min-w-0 max-w-full items-center gap-1">
              {i > 0 && (
                <span className="relative h-px w-3 shrink-0 overflow-hidden bg-border" aria-hidden="true">
                  {i <= index && <m.span variants={line} className="absolute inset-0 origin-left bg-foreground" />}
                </span>
              )}
              {state === "current" ? (
                <span
                  aria-current="step"
                  className="type-label flex min-h-11 min-w-0 items-center gap-2 rounded-sm bg-muted px-2.5 shadow-[inset_0_0_0_1.5px_var(--foreground)]"
                >
                  {label}
                </span>
              ) : (
                <Link
                  href={`/tools/${stepSlug}`}
                  className={cn(
                    "flex min-h-11 min-w-0 items-center gap-2 rounded-sm px-2.5 text-[0.9375rem] transition-colors duration-[var(--dur-2)] hover:bg-hover",
                    state === "next" && "text-muted-foreground"
                  )}
                >
                  {label}
                </Link>
              )}
            </m.li>
          )
        })}
      </m.ol>
    </m.nav>
  )
}
