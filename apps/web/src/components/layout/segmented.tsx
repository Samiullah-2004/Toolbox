"use client"

import { useId, useRef } from "react"
import { m } from "motion/react"
import { cn } from "cn"

export type SegmentedOption<T extends string> = {
  value: T
  label: string
  icon?: React.ReactNode
}

/**
 * A segmented control as an ARIA radio group: one Tab stop (the chosen option), arrow keys move and
 * choose (with Home and End), and a paper thumb slides under the chosen option. The thumb's
 * layoutId is unique per instance, so the footer's and the menu's controls never pull each other's
 * thumb. Calm mode: Motion drops the slide, so the thumb simply appears.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  labelledBy,
}: {
  options: SegmentedOption<T>[]
  value: T
  /** `origin` is the option's button, for effects that start from it (the theme circle) */
  onChange: (value: T, origin: HTMLButtonElement) => void
  /** accessible name, when no visible heading names the group */
  label: string
  labelledBy?: string
}) {
  const thumb = useId()
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const current = Math.max(0, options.findIndex((option) => option.value === value))

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const last = options.length - 1
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? current === last ? 0 : current + 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? current === 0 ? last : current - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : -1
    if (next < 0) return
    event.preventDefault()
    const button = buttons.current[next]
    if (!button) return
    button.focus()
    onChange(options[next].value, button)
  }

  return (
    <div
      role="radiogroup"
      {...(labelledBy ? { "aria-labelledby": labelledBy } : { "aria-label": label })}
      onKeyDown={onKeyDown}
      className="grid auto-cols-fr grid-flow-col gap-1 rounded-md bg-muted p-1"
    >
      {options.map((option, index) => {
        const checked = index === current
        return (
          <button
            key={option.value}
            ref={(node) => {
              buttons.current[index] = node
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={(event) => onChange(option.value, event.currentTarget)}
            className={cn(
              // 40px tall inside the 4px track padding, so each option's hit area reaches 44px
              "relative isolate flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-sm px-2 text-[0.9375rem] font-semibold whitespace-nowrap text-muted-foreground",
              "transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:text-foreground",
              "after:absolute after:-inset-0.5",
              checked && "text-foreground"
            )}
          >
            {checked && (
              <m.span
                layoutId={`segmented-thumb-${thumb}`}
                aria-hidden="true"
                className="absolute inset-0 -z-10 rounded-sm bg-card shadow-print dark:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_12%)]"
              />
            )}
            {option.icon}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
