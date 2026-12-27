"use client"

// Small building blocks shared by the audio and video tools.

import { useCallback, useRef, useState } from "react"
import { m } from "motion/react"
import { Check, Film, Info, Music, RefreshCw, TriangleAlert } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { useObjectUrlRef } from "@/hooks/use-object-url-ref"
import { formatBytes } from "@/lib/format"
import { formatTime } from "@/lib/media/commands"
import { probeMedia } from "@/lib/media/ffmpeg"
import { fileTypeLabel } from "@/lib/tools"

/**
 * Calls back with the length of a loaded <audio> or <video>. Recordings made in a browser (WebM)
 * don't say how long they are; jumping far past the end makes the browser work it out.
 * Returns a function that stops waiting, for when the element or its file changes first.
 */
export function whenLengthKnown(element: HTMLMediaElement, onLength: (seconds: number) => void): () => void {
  if (Number.isFinite(element.duration)) {
    onLength(element.duration)
    return () => {}
  }
  const source = element.currentSrc
  const stop = () => element.removeEventListener("durationchange", found)
  function found() {
    // a different file was loaded meanwhile: this answer belongs to nobody
    if (element.currentSrc !== source) return stop()
    if (!Number.isFinite(element.duration)) return
    stop()
    element.currentTime = 0
    onLength(element.duration)
  }
  element.addEventListener("durationchange", found)
  element.currentTime = 1e101
  return stop
}

/** A player for the chosen file. Reports its length, and works out the length itself when the browser can't play it. */
export function MediaPreview({
  file,
  kind,
  onDuration,
  onTime,
  onPlay,
  mediaRef,
  className,
}: {
  file: File
  kind: "video" | "audio"
  onDuration: (seconds: number) => void
  /** the playing position, while it plays or is moved */
  onTime?: (seconds: number) => void
  /** the person pressed play (a browser only lets sound be processed after that) */
  onPlay?: () => void
  /** lets the tool seek and read the playing position */
  mediaRef?: React.RefObject<HTMLMediaElement | null>
  className?: string
}) {
  const [cantPlay, setCantPlay] = useState(false)
  const stopWaiting = useRef<(() => void) | null>(null)
  const srcRef = useObjectUrlRef<HTMLMediaElement>(file)
  const setRefs = useCallback(
    (element: HTMLMediaElement | null) => {
      if (mediaRef) mediaRef.current = element
      const release = srcRef(element)
      return () => {
        // stop waiting for the old file's length when the file changes or the player goes away
        stopWaiting.current?.()
        stopWaiting.current = null
        release?.()
      }
    },
    [srcRef, mediaRef]
  )

  const giveUp = () => {
    setCantPlay(true)
    // Some formats (like iPhone HEVC video) can be converted even when the browser can't show them
    probeMedia(file)
      .then((info) => info.duration && onDuration(info.duration))
      .catch(() => {})
  }

  if (cantPlay) {
    return (
      <p className="flex items-start gap-2 rounded-md bg-muted px-3 py-2.5 text-sm text-muted-foreground">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
        Your browser can&apos;t show a preview of this file, but Toolbox can still work with it.
      </p>
    )
  }

  const shared = {
    ref: setRefs,
    controls: true,
    preload: "metadata" as const,
    onLoadedMetadata: (event: React.SyntheticEvent<HTMLMediaElement>) => {
      stopWaiting.current?.()
      stopWaiting.current = whenLengthKnown(event.currentTarget, onDuration)
    },
    onTimeUpdate: (event: React.SyntheticEvent<HTMLMediaElement>) => onTime?.(event.currentTarget.currentTime),
    onPlay,
    onError: giveUp,
  }
  return kind === "video" ? (
    <video {...shared} playsInline className={cn("max-h-72 w-full rounded-md bg-black", className)} />
  ) : (
    <audio {...shared} className={cn("w-full", className)} />
  )
}

/** The chosen file at the top of a tool, as a "print": name, details and a way to pick another */
export function FileCard({
  file,
  kind,
  detail,
  onReplace,
}: {
  file: File
  kind: "video" | "audio"
  detail?: string
  onReplace: () => void
}) {
  const Icon = kind === "video" ? Film : Music
  return (
    <div className="flex min-h-[72px] items-center gap-3 rounded-md border bg-card p-2 pr-2.5">
      <span className="relative flex size-14 shrink-0 items-center justify-center rounded-xs bg-paper text-muted-foreground shadow-print">
        <Icon className="size-6" aria-hidden="true" />
        <span aria-hidden="true" className="type-figures absolute right-0.5 bottom-0.5 rounded-xs bg-card px-1 leading-4 text-muted-foreground">
          {fileTypeLabel(file)}
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="type-label truncate">{file.name}</p>
        <p className="type-figures text-muted-foreground">
          {formatBytes(file.size)}
          {detail && <> &middot; {detail}</>}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onReplace} className="max-sm:w-11 max-sm:px-0">
        <RefreshCw />
        <span className="max-sm:sr-only">Replace</span>
      </Button>
    </div>
  )
}

export interface Choice<T extends string | number> {
  value: T
  title: string
  text?: string
  icon?: React.ComponentType<{ className?: string }>
  disabled?: boolean
}

/**
 * A row of cards where exactly one is chosen: a radio group with one Tab stop and arrow keys.
 * The chosen card gets a 2px ink ring that glides to it (the default spring, no overshoot) and a
 * check in its corner. Calm mode: the ring simply moves, without the glide.
 */
export function ChoiceCards<T extends string | number>({
  label,
  value,
  onChange,
  choices,
  name,
  className,
}: {
  /** shown above the cards, so it is clear what the choice is about */
  label: string
  value: T
  onChange: (value: T) => void
  choices: Choice<T>[]
  /** keeps the sliding highlight of different groups apart */
  name: string
  className?: string
}) {
  const index = Math.max(0, choices.findIndex((choice) => choice.value === value))

  // Like any group of radio buttons: one Tab stop for the group, arrow keys move the choice
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0
    if (!step) return
    event.preventDefault()
    // the next choice that can be picked, skipping disabled ones
    let next = index
    for (let tries = 0; tries < choices.length; tries++) {
      next = (next + step + choices.length) % choices.length
      if (!choices[next].disabled) break
    }
    if (choices[next].disabled || next === index) return
    onChange(choices[next].value)
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=radio]")
    buttons[next]?.focus()
  }

  return (
    <div>
      <p id={`${name}-label`} className="type-label mb-2">
        {label}
      </p>
      <div role="radiogroup" aria-labelledby={`${name}-label`} onKeyDown={onKeyDown} className={cn("grid gap-2", className)}>
        {choices.map((choice, i) => {
          const on = choice.value === value
          return (
            <button
              key={choice.value}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={i === index ? 0 : -1}
              disabled={choice.disabled}
              onClick={() => onChange(choice.value)}
              className={cn(
                "relative isolate min-h-14 min-w-0 rounded-md border border-input bg-card p-3 pr-7 text-left transition-[background-color,border-color,scale] duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:bg-hover active:duration-[var(--dur-1)] motion-safe:active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
                // with an icon: side by side on phones, stacked on bigger screens
                choice.icon && "flex items-center gap-3 sm:flex-col sm:items-start sm:p-4 sm:pr-8"
              )}
            >
              {on && (
                <m.span
                  layoutId={`choice-${name}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-px z-10 rounded-md shadow-[inset_0_0_0_2px_var(--foreground)]"
                />
              )}
              {on && <Check aria-hidden="true" strokeWidth={2.5} className="absolute top-2 right-2 size-4 text-foreground" />}
              {choice.icon && (
                <span
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-sm transition-colors duration-[var(--dur-2)]",
                    on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  )}
                >
                  <choice.icon className="size-5" aria-hidden="true" />
                </span>
              )}
              <span className="min-w-0">
                <span className="block text-[0.9375rem] leading-snug font-semibold">{choice.title}</span>
                {choice.text && <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{choice.text}</span>}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * A labelled fader: a native range input drawn as a mixing-desk slider (tm-fader in motion-tools.css),
 * with its current value in a mono box that updates straight away.
 */
export function SliderField({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
  hint,
}: {
  id: string
  label: string
  value: number
  min: number
  max: number
  step: number
  display: string
  onChange: (value: number) => void
  hint?: string
}) {
  const fill = max > min ? Math.min(Math.max((value - min) / (max - min), 0), 1) : 0
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="type-label">
          {label}
        </label>
        <output htmlFor={id} className="type-figures-lg shrink-0 rounded-xs bg-muted px-2 py-0.5 text-foreground">
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="tm-fader mt-1"
        style={{ "--tm-fill": `${(fill * 100).toFixed(2)}%` } as React.CSSProperties}
      />
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** A problem or a note, shown inside a tool */
export function Notice({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "warning" | "error" }) {
  return (
    <p
      role={tone === "error" ? "alert" : undefined}
      className={cn(
        "flex items-start gap-2.5 rounded-md px-3 py-2.5 text-[0.9375rem] leading-snug",
        tone === "error" ? "bg-destructive/10 text-foreground" : tone === "warning" ? "bg-warning/10 text-foreground" : "bg-muted text-muted-foreground"
      )}
    >
      {tone === "info" ? (
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      ) : (
        <TriangleAlert className={cn("mt-0.5 size-4 shrink-0", tone === "warning" ? "text-warning" : "text-destructive")} aria-hidden="true" />
      )}
      <span className="min-w-0">{children}</span>
    </p>
  )
}

export const durationText = (seconds: number | null) => (seconds === null ? "Reading..." : formatTime(seconds, false))

/** "video" for movie files, "audio" for the rest */
export const kindOfFile = (file: File): "video" | "audio" =>
  file.type.startsWith("video/") || /\.(mp4|mov|mkv|webm|avi|m4v|3gp|hevc)$/i.test(file.name) ? "video" : "audio"
