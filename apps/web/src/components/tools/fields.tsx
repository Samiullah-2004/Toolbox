"use client"

// The form fields every tool shares, so a number, a colour or a quick size looks and works the same
// everywhere: a 44px box, a 2px focus ring, the label above and the unit inside.

import { useId, useState } from "react"
import { cn } from "cn"

export const fieldClass =
  "h-11 w-full rounded-sm border border-input bg-card px-3 text-base outline-none transition-[border-color,box-shadow] duration-[var(--dur-2)] focus-visible:border-foreground focus-visible:ring-3 focus-visible:ring-ring/40 aria-invalid:border-destructive disabled:opacity-50"

export function TextField({
  label,
  value,
  onChange,
  hint,
  invalid,
  className,
  ...props
}: {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: React.ReactNode
  invalid?: boolean
  className?: string
} & Omit<React.ComponentProps<"input">, "value" | "onChange">) {
  const id = useId()
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="type-label">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid || undefined}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={cn(fieldClass, "mt-1.5")}
        {...props}
      />
      {hint && (
        <p id={`${id}-hint`} className={cn("mt-1 text-sm", invalid ? "text-destructive" : "text-muted-foreground")}>
          {hint}
        </p>
      )}
    </div>
  )
}

/**
 * A whole number. While typing, the box may be empty or too small; the tool only ever gets a number
 * inside the limits, and the box shows that number once the person leaves it.
 */
export function NumberField({
  label,
  value,
  onChange,
  min = 1,
  max = 10000,
  unit,
  className,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  unit?: string
  className?: string
}) {
  const id = useId()
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <div className={cn("min-w-0 flex-1", className)}>
      <label htmlFor={id} className="type-label">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={typed ?? (value ? String(value) : "")}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, 6)
            setTyped(digits)
            if (digits && Number(digits) >= min) onChange(Math.min(max, Number(digits)))
          }}
          onBlur={() => {
            if (typed !== null && typed !== "" && Number(typed) < min) onChange(min)
            setTyped(null)
          }}
          onKeyDown={(event) => {
            const step = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0
            if (!step) return
            event.preventDefault()
            setTyped(null)
            onChange(Math.min(max, Math.max(min, value + step * (event.shiftKey ? 10 : 1))))
          }}
          className={cn(fieldClass, "tabular-nums", unit && "pr-10")}
        />
        {unit && <span className="type-figures pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">{unit}</span>}
      </div>
    </div>
  )
}

/** Small one-tap values under a label ("25%", "WhatsApp DP 500 × 500"). They wrap, and each is 44px to the finger. */
export function QuickPicks<T extends string | number>({
  label,
  value,
  picks,
  onPick,
}: {
  label: string
  /** the pick that matches the current settings, if one does */
  value: T | null
  picks: { value: T; title: string; detail?: string; disabled?: boolean }[]
  onPick: (value: T) => void
}) {
  const id = useId()
  return (
    <div>
      <p id={id} className="type-label">
        {label}
      </p>
      <div role="group" aria-labelledby={id} className="mt-2 flex flex-wrap gap-2">
        {picks.map((pick) => {
          const on = pick.value === value
          return (
            <button
              key={pick.value}
              type="button"
              aria-pressed={on}
              disabled={pick.disabled}
              onClick={() => onPick(pick.value)}
              className={cn(
                "min-h-11 rounded-sm border border-input bg-card px-3 text-[0.9375rem] font-medium transition-[background-color,border-color,box-shadow,scale] duration-[var(--dur-2)] hover:bg-hover active:duration-[var(--dur-1)] motion-safe:active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
                on && "border-foreground shadow-[inset_0_0_0_1px_var(--foreground)]"
              )}
            >
              {pick.title}
              {pick.detail && <span className="type-figures ml-1.5 text-muted-foreground">{pick.detail}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** One yes-or-no choice, with a line saying what it does. The whole row is the target. */
export function ToggleField({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border bg-card p-3 transition-[border-color,box-shadow,background-color] duration-[var(--dur-2)] hover:bg-hover has-checked:border-foreground has-checked:shadow-[inset_0_0_0_1px_var(--foreground)] has-focus-visible:ring-3 has-focus-visible:ring-ring/40">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="size-5 shrink-0 accent-primary outline-none" />
      <span className="min-w-0">
        <span className="type-label block">{label}</span>
        {hint && <span className="block text-sm text-muted-foreground">{hint}</span>}
      </span>
    </label>
  )
}

/** Ready colours plus "any colour", as one radio group. `none` adds a see-through choice. */
export function ColourField({
  label,
  value,
  onChange,
  colours,
  none,
}: {
  label: string
  /** "#rrggbb", or null for see-through */
  value: string | null
  onChange: (value: string | null) => void
  colours: { value: string; name: string }[]
  none?: string
}) {
  const id = useId()
  const custom = value !== null && !colours.some((colour) => colour.value === value)
  const swatch =
    "relative flex size-11 items-center justify-center rounded-sm border border-input transition-[box-shadow,scale] duration-[var(--dur-2)] motion-safe:active:scale-[0.96]"
  const ring = "shadow-[0_0_0_2px_var(--card),0_0_0_4px_var(--foreground)]"
  return (
    <div>
      <p id={id} className="type-label">
        {label}
        <span className="ml-2 font-normal text-muted-foreground">
          {value === null ? none : (colours.find((colour) => colour.value === value)?.name ?? value)}
        </span>
      </p>
      <div role="group" aria-labelledby={id} className="mt-2 flex flex-wrap gap-2.5">
        {none && (
          <button type="button" aria-pressed={value === null} aria-label={none} onClick={() => onChange(null)} className={cn(swatch, "tm-checker", value === null && ring)} />
        )}
        {colours.map((colour) => (
          <button
            key={colour.value}
            type="button"
            aria-pressed={value === colour.value}
            aria-label={colour.name}
            onClick={() => onChange(colour.value)}
            className={cn(swatch, value === colour.value && ring)}
            style={{ background: colour.value }}
          />
        ))}
        {/* the browser's own colour picker, drawn as a swatch of every colour */}
        <label className={cn(swatch, "cursor-pointer overflow-hidden focus-within:ring-3 focus-within:ring-ring/40", custom && ring)} style={{ background: custom ? value : "conic-gradient(#d33,#dd3,#3b3,#3bd,#33d,#d3d,#d33)" }}>
          <span className="sr-only">Any colour</span>
          <input
            type="color"
            value={value ?? "#2f6f5e"}
            onChange={(event) => onChange(event.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  )
}
