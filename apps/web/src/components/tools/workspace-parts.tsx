"use client"

// Building blocks shared by every tool workspace: getting files in, showing progress,
// and handing the result back to the user.

import { useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { animate, AnimatePresence, m, useMotionValue, useTransform, type Variants } from "motion/react"
import { ArrowRight, Check, CloudUpload, Copy, Download, FolderOpen, Lock, RotateCcw, TriangleAlert, Workflow, X } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
import { Button, buttonVariants } from "@/components/ui/button"
import { LiveMascot } from "@/components/brand/live-mascot"
import { Mascot } from "@/components/brand/mascot"
import { Burst } from "@/components/motion/burst"
import { CountBetween } from "@/components/motion/count-between"
import { DashedOutline } from "@/components/motion/dashed-outline"
import { FlipText } from "@/components/motion/flip-text"
import { useOffscreenPause } from "@/components/motion/use-offscreen-pause"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"
import { ToolIcon } from "@/components/tools/tool-icon"
import { useToolSession } from "@/components/tools/tool-session"
import { useBringIntoView } from "@/hooks/use-bring-into-view"
import { useObjectUrlRef } from "@/hooks/use-object-url-ref"
import { useWindowFileDrop } from "@/hooks/use-window-file-drop"
import { categoryStyles } from "@/lib/category-styles"
import { downloadBytes } from "@/lib/download"
import { friendlyError } from "@/lib/errors"
import { handOffFiles, receiveHandoffs } from "@/lib/file-handoff"
import { formatBytes } from "@/lib/format"
import { leaveChain, useChainStep } from "@/lib/jugaad-store"
import { swapPreset } from "@/lib/motion"
import {
  acceptAttribute,
  acceptLabel,
  acceptsFile,
  getTool,
  hasPageLimit,
  maxFileSizeMB,
  SERVER_PAGE_LIMIT,
  type Tool,
} from "@/lib/tools"

// Stable keys for File objects, so list animations can track each file
const fileIds = new WeakMap<File, number>()
let nextFileId = 0
export const fileKey = (file: File) => {
  if (!fileIds.has(file)) fileIds.set(file, nextFileId++)
  return fileIds.get(file)!
}

/**
 * Everything about getting files into a tool: the file picker, dropping anywhere on the page,
 * and files handed over from another page. All of them go through the same type and size checks.
 */
export function useToolFiles(tool: Tool) {
  const inputRef = useRef<HTMLInputElement>(null)
  const { files, setFiles, setFinished } = useToolSession()
  const maxMB = maxFileSizeMB(tool)

  const addFiles = (incoming: File[], { replace = false } = {}) => {
    const wrongType = incoming.filter((f) => !acceptsFile(tool, f))
    const empty = incoming.filter((f) => acceptsFile(tool, f) && f.size === 0)
    const tooBig = incoming.filter((f) => acceptsFile(tool, f) && f.size > maxMB * 1024 * 1024)
    const accepted = incoming.filter((f) => !wrongType.includes(f) && !empty.includes(f) && !tooBig.includes(f))

    if (wrongType.length) {
      toast.error(
        wrongType.length === 1
          ? `"${wrongType[0].name}" can't be used here`
          : `${wrongType.length} files can't be used here`,
        { description: `${tool.name} accepts: ${acceptLabel(tool)}.` }
      )
    }
    if (empty.length) {
      toast.error(empty.length === 1 ? `"${empty[0].name}" is empty` : `${empty.length} files are empty`, {
        description: "There is nothing inside to work with. Check that the file saved or downloaded properly, then choose it again.",
      })
    }
    if (tooBig.length) {
      toast.error(tooBig.length === 1 ? `"${tooBig[0].name}" is too large` : `${tooBig.length} files are too large`, {
        description: `Files for ${tool.name} must be under ${maxMB} MB${tool.multiple ? " each" : ""}.`,
      })
    }
    if (!accepted.length) return
    setFinished(false)
    if (!tool.multiple) return setFiles([accepted[0]])
    const next = [...(replace ? [] : files), ...accepted]
    if (tool.maxFiles && next.length > tool.maxFiles) {
      toast.error(`${tool.name} takes up to ${tool.maxFiles} files at a time`, {
        description: `The first ${tool.maxFiles} were kept.`,
      })
    }
    setFiles(tool.maxFiles ? next.slice(0, tool.maxFiles) : next)
  }

  // Files handed over from another page (the home page's "Not sure which tool?", or another
  // tool's result). Next.js keeps visited pages alive and hidden, so subscribe whenever the
  // page is shown, not only on first mount. Layout effects re-run on reveal, before paint.
  const onHandoff = useEffectEvent((handed: File[]) => addFiles(handed, { replace: true }))
  useLayoutEffect(() => receiveHandoffs(tool.slug, (handed) => onHandoff(handed)), [tool.slug])

  const dragging = useWindowFileDrop(addFiles, tool.input === "files")

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      className="hidden"
      accept={acceptAttribute(tool)}
      multiple={tool.multiple}
      onChange={(e) => {
        addFiles(Array.from(e.target.files ?? []))
        e.target.value = ""
      }}
    />
  )

  return {
    files,
    setFiles,
    addFiles,
    dragging,
    maxMB,
    fileInput,
    chooseFiles: () => inputRef.current?.click(),
    removeAt: (index: number) => setFiles((current) => current.filter((_, i) => i !== index)),
  }
}

/**
 * Marks the element `data-dragging` while files are dragged anywhere over the page. Counted, because
 * dragenter and dragleave fire for every element the pointer crosses. Written straight to the DOM, so
 * a drag never re-renders the tool.
 */
function useFileDragMark<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    let depth = 0
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files") ?? false
    const mark = (on: boolean) => element.toggleAttribute("data-dragging", on)
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth++
      mark(true)
    }
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth = Math.max(0, depth - 1)
      if (depth === 0) mark(false)
    }
    const onEnd = () => {
      depth = 0
      mark(false)
    }
    window.addEventListener("dragenter", onEnter)
    window.addEventListener("dragleave", onLeave)
    window.addEventListener("drop", onEnd)
    window.addEventListener("dragend", onEnd)
    return () => {
      window.removeEventListener("dragenter", onEnter)
      window.removeEventListener("dragleave", onLeave)
      window.removeEventListener("drop", onEnd)
      window.removeEventListener("dragend", onEnd)
    }
  }, [])
  return ref
}

/** The big "drop your file here" area */
export function FileDropzone({ tool, onChoose }: { tool: Tool; onChoose: () => void }) {
  const maxMB = maxFileSizeMB(tool)
  const zone = useFileDragMark<HTMLButtonElement>()
  const stack = useOffscreenPause<HTMLSpanElement>()
  // the paper fans out on hover, and while a file is being dragged over the page
  const fan = "transition-transform duration-500 ease-[var(--ease-spring)]"
  return (
    <m.button
      ref={zone}
      key="dropzone"
      {...swapPreset}
      type="button"
      onClick={onChoose}
      className="tm-dropzone group relative flex min-h-80 w-full flex-col items-center justify-center gap-6 rounded-[1.6rem] px-6 py-12 text-center outline-none transition-colors duration-300 hover:bg-[color-mix(in_oklch,var(--zone)_7%,transparent)] focus-visible:ring-3 focus-visible:ring-ring/40"
      style={{ "--zone": `var(--fill-${tool.category})` } as React.CSSProperties}
    >
      <DashedOutline radius={24} />
      {/* a little stack of paper that floats while it waits: the back sheets fan out, the front one lifts */}
      <span ref={stack} aria-hidden="true" className="tm-float tm-pausable relative block h-28 w-24">
        <span
          className={cn(
            fan,
            "absolute inset-0 rounded-xl border border-black/10 bg-[#ecedf5] shadow-sm [transform:rotate(-9deg)] group-hover:[transform:translateX(-22px)_rotate(-16deg)] group-data-[dragging]:[transform:translateX(-26px)_rotate(-18deg)]"
          )}
        />
        <span
          className={cn(
            fan,
            "absolute inset-0 rounded-xl border border-black/10 bg-[#ecedf5] shadow-sm [transform:rotate(7deg)] group-hover:[transform:translateX(22px)_rotate(14deg)] group-data-[dragging]:[transform:translateX(26px)_rotate(16deg)]"
          )}
        />
        <span
          className={cn(
            fan,
            "absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl border border-black/10 bg-white shadow-md group-hover:-translate-y-3 group-data-[dragging]:-translate-y-4"
          )}
        >
          <span className={cn("flex size-11 items-center justify-center rounded-lg", categoryStyles[tool.category].tile)}>
            <CloudUpload className="size-6 animate-breathe group-hover:[animation-play-state:paused] group-data-[dragging]:[animation-play-state:paused]" />
          </span>
          <span className="h-1 w-12 rounded-full bg-[#0a0b1a]/15" />
          <span className="h-1 w-8 rounded-full bg-[#0a0b1a]/15" />
        </span>
      </span>
      <span className="space-y-2">
        <span className="title block text-2xl sm:text-3xl">
          <span className="sm:hidden">Tap to choose your {tool.multiple ? "files" : "file"}</span>
          <span className="hidden sm:inline">Drop your {tool.multiple ? "files" : "file"} here</span>
        </span>
        <span className="block text-sm text-muted-foreground">
          {acceptLabel(tool)} &middot; up to {maxMB} MB{tool.multiple ? " each" : ""}
          {hasPageLimit(tool) && ` · max ${SERVER_PAGE_LIMIT} pages`}
        </span>
      </span>
      <span className={buttonVariants({ size: "lg", className: "rounded-full px-6 group-hover:shadow-md" })}>
        <FolderOpen className="transition-transform group-hover:-rotate-6" />
        Choose {tool.multiple ? "files" : "file"}
      </span>
    </m.button>
  )
}

/** How much of the tool's size limit a file uses. Amber when it gets close. */
export function SizeBar({ size, maxMB }: { size: number; maxMB: number }) {
  const ratio = Math.min(size / (maxMB * 1024 * 1024), 1)
  const percent = Math.max(Math.round(ratio * 100), 1)
  return (
    <div className="mt-1.5 flex items-center gap-2" title={`${percent}% of the ${maxMB} MB limit`}>
      <div
        role="meter"
        aria-label="File size compared to the limit"
        aria-valuemin={0}
        aria-valuemax={maxMB}
        aria-valuenow={Number((size / 1024 / 1024).toFixed(2))}
        className="h-1 w-full max-w-40 overflow-hidden rounded-full bg-muted"
      >
        {/* grows with scaleX (no layout work per frame); calm mode shows it filled straight away */}
        <m.div
          className={cn("h-full w-full origin-left rounded-full", ratio > 0.8 ? "bg-warning" : "bg-success")}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: percent / 100 }}
          transition={{ duration: 0.7, ease: [0.23, 1, 0.32, 1], delay: 0.15 }}
        />
      </div>
      <span className="shrink-0 text-[0.7rem] text-muted-foreground tabular-nums">of {maxMB} MB</span>
    </div>
  )
}

/** The bar under a workspace: where the file goes on the left, actions on the right */
export function WorkspaceFooter({ tool, children }: { tool: Tool; children: React.ReactNode }) {
  return (
    // On phones the action bar sticks to the bottom of the screen, where the thumb is (Fitts's law);
    // the privacy line is already in the page header there, so the bar stays slim.
    <div data-sticky-actions className="flex flex-col-reverse gap-3 rounded-b-3xl border-t bg-muted/40 p-4 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:bg-card/95 max-sm:shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.25)] max-sm:backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <p className="flex items-center gap-2 text-xs text-muted-foreground max-sm:hidden">
        {tool.runsOn === "browser" || !tool.live ? (
          <Lock className="size-3.5 shrink-0 text-success" aria-hidden="true" />
        ) : (
          <CloudUpload className="size-3.5 shrink-0 text-teal" aria-hidden="true" />
        )}
        {tool.runsOn === "browser"
          ? "Runs in your browser. Your files never leave this device."
          : tool.slug === "share-link"
            ? "Uploaded securely and deleted when the link stops working."
            : tool.live
              ? "Uploaded securely and deleted after 1 hour."
              : "Preview: nothing is uploaded yet. The finished tool deletes files after 1 hour."}
      </p>
      <div className="flex gap-2">{children}</div>
    </div>
  )
}

/**
 * The main action button. The moment it becomes usable it gives a small bounce, a band of light
 * sweeps across it once and a ring spreads out from it (calm mode: the ring only fades).
 */
export function ActionButton({
  ready,
  onClick,
  children,
  hint,
}: {
  ready: boolean
  onClick: () => void
  children: React.ReactNode
  /** Why the button can't be pressed yet ("Choose at least one kind of detail"), shown while it is disabled */
  hint?: string
}) {
  const hintId = useId()
  const showHint = !ready && !!hint
  return (
    <div className="flex flex-1 flex-col gap-1 sm:flex-none">
      <m.div
        key={ready ? "ready" : "idle"}
        initial={ready ? { scale: 0.9 } : false}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 14 }}
        className="relative flex"
      >
        {ready && <span aria-hidden="true" className="tm-ready-ring" />}
        <Button
          size="lg"
          onClick={onClick}
          disabled={!ready}
          aria-describedby={showHint ? hintId : undefined}
          className={cn("group w-full", ready && "chamak chamak-once")}
          style={ready ? ({ "--chamak-delay": "0.18s" } as React.CSSProperties) : undefined}
        >
          {children}
          <ArrowRight className="transition-transform group-hover:translate-x-1" />
        </Button>
      </m.div>
      {showHint && (
        <p id={hintId} className="max-w-64 text-center text-xs text-muted-foreground sm:text-right">
          {hint}
        </p>
      )}
    </div>
  )
}

/* ---------- Running a job ---------- */

export interface ToolResult {
  bytes: Uint8Array
  fileName: string
  type?: string
  /** One line about what happened, e.g. "3 files, 12 pages" */
  summary: string
  /** What to show on screen, for results the browser can't preview by itself (text, tables, subtitles) */
  view?: ResultView
  /** The file to pass on to the next tool, when it isn't the result itself (a report about a document passes on the document) */
  handOff?: File
  /** Tools to suggest next for this particular result (Document Type Detection picks them by type) */
  next?: string[]
}

export type ResultView =
  | { kind: "text"; text: string }
  | { kind: "table"; rows: string[][] }
  | { kind: "cues"; cues: { start: string; end: string; text: string }[] }
  | { kind: "facts"; title: string; items: { label: string; value: string }[] }
  | { kind: "link"; url: string; note: string }

type JobState =
  /**
   * failure: what went wrong last time, in plain words, with the files and text it was run on. It shows only
   * while those are unchanged, so "Try again" never repeats a job for files that are no longer on screen.
   */
  | { status: "idle"; failure?: { message: string; files: File[]; text: string } }
  | { status: "working"; progress: number | null }
  | { status: "done"; result: ToolResult }

/**
 * Runs a tool's work with visible progress, a Cancel button, friendly errors and a result.
 * The work function receives an AbortSignal and a progress callback.
 */
export function useToolJob() {
  const { setFinished, files, text } = useToolSession()
  const [state, setState] = useState<JobState>({ status: "idle" })
  const controller = useRef<AbortController | null>(null)

  // Next.js keeps visited pages alive but hidden, so a job can finish while its page is hidden.
  // The panel swap animation can't run on a hidden page (it would stay stuck on "working"),
  // so hold the change back and apply it when the page is shown again.
  const shown = useRef(true)
  const pending = useRef<JobState | null>(null)
  useLayoutEffect(() => {
    shown.current = true
    if (pending.current) {
      const next = pending.current
      pending.current = null
      setState(next)
    }
    return () => {
      shown.current = false
    }
  }, [])
  const update = (next: JobState) => {
    if (shown.current) setState(next)
    else pending.current = next
  }

  // closing or reloading the tab in the middle of a job would throw the work away: the browser asks first
  // (moving to another page of the site is fine, the job carries on there)
  const busy = state.status === "working"
  useEffect(() => {
    if (!busy) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [busy])

  type Work = (signal: AbortSignal, onProgress: (fraction: number) => void) => Promise<ToolResult>
  const lastWork = useRef<Work | null>(null)

  const run = async (work: Work) => {
    lastWork.current = work
    controller.current = new AbortController()
    update({ status: "working", progress: null })
    try {
      const result = await work(controller.current.signal, (progress) => update({ status: "working", progress }))
      update({ status: "done", result })
      setFinished(true)
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        update({ status: "idle" })
        toast("Stopped", { description: "Nothing was changed. Your files are still here." })
        return
      }
      // the details stay in the console for whoever is fixing it; the person gets plain words
      console.error(error)
      update({ status: "idle", failure: { message: friendlyError(error), files, text } })
    }
  }

  const failed = state.status === "idle" ? state.failure : undefined
  const failure = failed && failed.files === files && failed.text === text ? failed.message : null
  const dismissFailure = () => setState({ status: "idle" })
  // changing a setting after a failure means the old job is no longer what is on screen: the message goes,
  // and the main button runs the new settings (clicks and typing inside the message itself don't count)
  const dismissIfEdited = (event: React.SyntheticEvent) => {
    const target = event.target as Element
    if (failure && !target.closest?.("[data-job-failure]")) dismissFailure()
  }

  return {
    state,
    run,
    /** What went wrong with the last job, or null */
    failure,
    /** The last job again, with the same settings (after a dropped connection, for example) */
    retry: () => lastWork.current && run(lastWork.current),
    dismissFailure,
    /** Put on the area with the files and settings, so editing them clears an old failure */
    dismissOnEdit: {
      onChangeCapture: dismissIfEdited,
      onInputCapture: dismissIfEdited,
      onPointerUpCapture: (event: React.PointerEvent) => {
        if ((event.target as Element).closest?.("button, input, select, textarea, label, [role=slider]")) dismissIfEdited(event)
      },
      onKeyDownCapture: (event: React.KeyboardEvent) => {
        if (!["Tab", "Shift", "Escape", "Control", "Alt", "Meta"].includes(event.key)) dismissIfEdited(event)
      },
    },
    cancel: () => controller.current?.abort(),
    reset: () => {
      setState({ status: "idle" })
      setFinished(false)
    },
  }
}

/**
 * What went wrong, shown where the person is working (not a toast that disappears), with a way to
 * try again. Read out by screen readers as soon as it appears.
 */
export function JobFailure({ message, onRetry, onDismiss }: { message: string; onRetry: () => void; onDismiss: () => void }) {
  const bringIntoView = useBringIntoView<HTMLDivElement>()
  return (
    // it shakes its head once as it appears, and the warning sign wiggles; calm mode: the
    // background flashes once instead (tm-failure)
    <m.div
      ref={bringIntoView}
      initial={swapPreset.initial}
      animate={{ ...swapPreset.animate, x: [0, -10, 9, -6, 4, -2, 0] }}
      exit={swapPreset.exit}
      transition={{ ...swapPreset.transition, x: { duration: 0.55, delay: 0.12, ease: "easeOut" } }}
      role="alert"
      data-job-failure
      className="tm-failure mx-4 mt-4 flex flex-col gap-3 rounded-2xl border border-destructive/30 bg-destructive/[0.07] p-4 sm:mx-6 sm:flex-row sm:items-start"
    >
      <m.span
        aria-hidden="true"
        className="flex shrink-0 origin-bottom"
        initial={{ rotate: 0 }}
        animate={{ rotate: [0, -16, 13, -9, 5, 0] }}
        transition={{ duration: 0.7, delay: 0.2, ease: "easeInOut" }}
      >
        <TriangleAlert className="size-5 text-destructive" />
      </m.span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">That didn&apos;t work</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{message}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button size="sm" onClick={onRetry}>
          <RotateCcw />
          Try again
        </Button>
        <Button size="sm" variant="ghost" onClick={onDismiss} aria-label="Close this message">
          <X />
        </Button>
      </div>
    </m.div>
  )
}

/**
 * The progress bar. The fill grows with scaleX (no layout work per frame) and stripes move along it
 * in full mode; the stripes are clipped to the filled part, so they never get squashed by the scale.
 * Filling is progress, not decoration, so it glides in calm mode too (without the stripes).
 * With no exact progress, a short bar sweeps back and forth (calm mode: the track gently pulses).
 */
function ProgressTrack({ label, progress }: { label: string; progress: number | null }) {
  const reduced = useReducedMotionSafe()
  const track = useOffscreenPause<HTMLDivElement>()
  const fill = useMotionValue(0)
  const clip = useTransform(fill, (value) => `inset(0 ${((1 - value) * 100).toFixed(2)}% 0 0)`)
  const known = progress !== null
  const target = progress ?? 0

  useEffect(() => {
    if (!known) {
      fill.jump(0)
      return
    }
    const controls = animate(fill, Math.min(Math.max(target, 0), 1), { duration: 0.45, ease: [0.23, 1, 0.32, 1] })
    return () => controls.stop()
  }, [fill, known, target])

  return (
    <div
      ref={track}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress === null ? undefined : Math.round(progress * 100)}
      className="tm-pausable relative h-2 w-full max-w-xs overflow-hidden rounded-full bg-muted"
    >
      {progress === null ? (
        // CSS, so it pauses off screen; calm mode turns it into a pulse across the whole track
        <div className="tm-sweep h-full w-1/3 rounded-full bg-primary" />
      ) : (
        <>
          <m.div className="h-full w-full origin-left rounded-full bg-primary" style={{ scaleX: fill }} />
          {!reduced && (
            <m.span aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-full" style={{ clipPath: clip }}>
              <span className="tm-stripes" />
            </m.span>
          )}
        </>
      )}
    </div>
  )
}

/** Shown while a job runs: Mistri at work, progress, and a way to stop */
export function WorkingPanel({ label, progress, onCancel }: { label: string; progress: number | null; onCancel: () => void }) {
  const bringIntoView = useBringIntoView<HTMLDivElement>()
  return (
    <m.div
      ref={bringIntoView}
      key="working"
      {...swapPreset}
      role="status"
      aria-live="polite"
      className="flex min-h-72 flex-col items-center justify-center gap-4 px-6 py-10 text-center"
    >
      <Mascot mood="working" className="w-32" label="Mistri at work" />
      <div>
        <p className="title text-2xl">Mistri is working on it...</p>
        <p className="mt-1 text-sm text-muted-foreground">{label}</p>
      </div>
      <ProgressTrack label={label} progress={progress} />
      {progress !== null && progress < 1 && (
        // a number as well as the bar: on a slow connection people can see it is still moving.
        // Its digits roll as they change (calm mode: they cross-fade)
        <p className="-mt-2 text-xs text-muted-foreground tabular-nums" aria-hidden="true">
          <FlipText text={`${Math.round(progress * 100)}%`} />
        </p>
      )}
      <Button variant="ghost" onClick={onCancel}>
        <X />
        Cancel
      </Button>
    </m.div>
  )
}

/** Lets people play or look at a video, sound or picture before downloading it */
/** Copies text, and says so for a moment */
function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
        } catch {
          toast.error("Couldn't copy", { description: "Your browser didn't allow copying. Select the text and copy it yourself." })
          return
        }
        setCopied(true)
        setTimeout(() => setCopied(false), 1600)
      }}
    >
      {/* the icons swap: the tick springs in (calm mode: they cross-fade) */}
      <span className="relative inline-flex size-3.5" aria-hidden="true">
        <AnimatePresence initial={false}>
          <m.span
            key={copied ? "copied" : "copy"}
            className="absolute inset-0 inline-flex"
            initial={{ opacity: 0, scale: 0.3, rotate: copied ? -35 : 0 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 560, damping: copied ? 15 : 28, opacity: { duration: 0.14 } }}
          >
            {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          </m.span>
        </AnimatePresence>
      </span>
      {copied ? "Copied" : label}
    </Button>
  )
}

/** Text, tables, subtitles and the like, shown on the page before downloading */
function ResultView({ view }: { view: ResultView }) {
  const box = "mt-4 w-full max-w-md rounded-2xl border bg-background text-left"
  switch (view.kind) {
    case "text":
      return (
        <div className={box}>
          <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
            <p className="text-xs font-medium text-muted-foreground">Text</p>
            <CopyButton text={view.text} label="Copy text" />
          </div>
          <pre dir="auto" className="max-h-60 overflow-auto px-3 py-2.5 font-sans text-sm leading-relaxed whitespace-pre-wrap">
            {view.text}
          </pre>
        </div>
      )
    case "table":
      return (
        <div className={cn(box, "max-h-60 overflow-auto")}>
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted">
              <tr>
                {view.rows[0].map((cell, i) => (
                  <th key={i} scope="col" className="px-3 py-2 text-left font-semibold whitespace-nowrap">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.rows.slice(1).map((row, r) => (
                <tr key={r} className="border-t">
                  {row.map((cell, c) => (
                    <td key={c} className="px-3 py-1.5 whitespace-nowrap tabular-nums">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case "cues":
      return (
        <ol className={cn(box, "max-h-60 divide-y overflow-auto")}>
          {view.cues.map((cue, i) => (
            <li key={i} className="flex gap-3 px-3 py-2 text-sm">
              <span className="shrink-0 pt-0.5 font-mono text-xs text-muted-foreground tabular-nums">
                {cue.start}
                <br />
                {cue.end}
              </span>
              <span dir="auto">{cue.text}</span>
            </li>
          ))}
        </ol>
      )
    case "facts":
      return (
        <div className={cn(box, "p-4")}>
          <p className="font-heading text-lg font-bold">{view.title}</p>
          <dl className="mt-2 space-y-1.5 text-sm">
            {view.items.map((item) => (
              <div key={item.label} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{item.label}</dt>
                <dd className="text-right font-medium">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )
    case "link":
      return (
        <div className={cn(box, "p-3")}>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-muted px-2.5 py-2 text-sm">{view.url}</code>
            <CopyButton text={view.url} label="Copy link" />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{view.note}</p>
        </div>
      )
  }
}

function ResultPreview({ result }: { result: ToolResult }) {
  const type = result.type ?? ""
  const blob = useMemo(() => new Blob([result.bytes as BlobPart], { type }), [result, type])
  const mediaRef = useObjectUrlRef<HTMLMediaElement>(blob)
  const imageRef = useObjectUrlRef<HTMLImageElement>(blob)

  if (result.view) return <ResultView view={result.view} />
  if (type.startsWith("video/")) {
    return <video ref={mediaRef} controls playsInline preload="metadata" className="mt-4 max-h-64 w-full max-w-md rounded-xl bg-black" />
  }
  if (type.startsWith("audio/")) {
    return <audio ref={mediaRef} controls preload="metadata" className="mt-4 w-full max-w-md" />
  }
  if (type.startsWith("image/")) {
    // eslint-disable-next-line @next/next/no-img-element -- a temporary local picture, nothing to optimise
    return <img ref={imageRef} alt="Preview of your result" className="mt-4 max-h-64 rounded-xl border" />
  }
  return null
}

/**
 * The result panel comes in piece by piece: the panel itself fades in, then Mistri, the title, the
 * summary, the preview, the file and the buttons rise one after another. Calm mode: the same order,
 * as fades (Motion drops the movement).
 */
const resultPanel: Variants = {
  hidden: swapPreset.initial,
  show: { ...swapPreset.animate, transition: { ...swapPreset.transition, staggerChildren: 0.065, delayChildren: 0.06 } },
  exit: { ...swapPreset.exit, transition: swapPreset.transition },
}
/** the button into the next step of a chain springs up a little bigger */
const nextStepItem: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.92 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 420, damping: 18, opacity: { duration: 0.25 } } },
}
const resultItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 380, damping: 30, opacity: { duration: 0.3, ease: [0.23, 1, 0.32, 1] } } },
}

/**
 * When a file came out smaller as the same kind of file (compressing, resizing, merging), how much was saved,
 * counted down from the old size to the new one. Other results (a PDF turned into text) don't compare.
 */
function SizeSaving({ result, type }: { result: ToolResult; type: string }) {
  const { files } = useToolSession()
  const before = files.reduce((sum, f) => sum + f.size, 0)
  const after = result.bytes.length
  // the same kind of file on both sides (image to image, PDF to PDF), so the sizes compare fairly
  const family = (mime: string) => (mime === "application/pdf" ? "pdf" : mime.split("/")[0])
  const sameFormat = files.length > 0 && ["pdf", "image", "video", "audio"].includes(family(type)) && files.every((f) => family(f.type) === family(type))
  const saved = before > 0 ? 1 - after / before : 0
  const reduced = useReducedMotionSafe()
  if (!sameFormat || saved < 0.05) return null
  // the count runs for about 1.35 s (CountBetween's delay and duration); the pill pops in as it lands.
  // Calm mode has no count, so the pill simply fades in
  const landed = reduced ? 0.15 : 1.3
  return (
    <m.p variants={resultItem} className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl bg-success/10 px-4 py-2.5 text-success">
      {/* the old size is struck through by a line that draws itself */}
      <s className="relative text-sm text-muted-foreground no-underline">
        {formatBytes(before)}
        <m.span
          aria-hidden="true"
          className="absolute inset-x-[-2px] top-1/2 h-px origin-left bg-current"
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.45, delay: 0.35, ease: [0.65, 0, 0.35, 1], opacity: { duration: 0.1, delay: 0.35 } }}
        />
      </s>
      <span className="title text-2xl tabular-nums">
        <CountBetween from={before} to={after} format={(v) => formatBytes(Math.round(v))} />
      </span>
      <m.span
        className="inline-block rounded-full bg-success px-2.5 py-0.5 text-xs font-semibold text-white dark:text-[#0a0b1a]"
        initial={{ opacity: 0, scale: 0.4 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 520, damping: 14, delay: landed, opacity: { duration: 0.2, delay: landed } }}
      >
        {Math.round(saved * 100)}% smaller
      </m.span>
    </m.p>
  )
}

/** Shown when the result is ready: download it, or send it straight into another tool */
export function ResultPanel({
  tool,
  result,
  nextTools = [],
  onStartOver,
}: {
  tool: Tool
  result: ToolResult
  /** Tools the result can go into next (Jugaad Mode) */
  nextTools?: string[]
  onStartOver: () => void
}) {
  const router = useRouter()
  const reduced = useReducedMotionSafe()
  const bringIntoView = useBringIntoView<HTMLDivElement>()
  const type = result.type ?? "application/pdf"
  const step = useChainStep(tool.slug)
  // the last step of a chain ends Jugaad Mode; remember the chain to say well done
  const [finishedChain] = useState(() => (step?.last ? step.chain : null))
  useEffect(() => {
    if (finishedChain) leaveChain()
  }, [finishedChain])
  const file = useMemo(() => result.handOff ?? new File([result.bytes as BlobPart], result.fileName, { type }), [result, type])
  // only offer tools that work and that can open this result (a ZIP or the wrong kind of file would be turned away)
  const canTake = (slug: string | null | undefined): slug is string => {
    const next = slug ? getTool(slug) : undefined
    return !!next?.live && acceptsFile(next, file)
  }
  const chainNext = canTake(step?.next) ? getTool(step.next)! : null
  // the chain goes on, but this result can't: say why, instead of a button that leads nowhere
  const chainStuck = step?.next && !chainNext && getTool(step.next)?.live ? getTool(step.next)! : null
  const others = nextTools.filter((slug) => slug !== chainNext?.slug && canTake(slug))

  const sendTo = (slug: string) => {
    handOffFiles(slug, [file])
    router.push(`/tools/${slug}`)
  }

  // feedback that the download happened, and a check before throwing away a result that wasn't saved
  const [downloaded, setDownloaded] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const download = () => {
    downloadBytes(result.bytes, result.fileName, type)
    setDownloaded(true)
    setConfirming(false)
  }

  return (
    <m.div
      ref={bringIntoView}
      key="done"
      variants={resultPanel}
      initial="hidden"
      animate="show"
      exit="exit"
      className="flex flex-col items-center px-4 py-8 text-center sm:px-6"
    >
      <m.div variants={resultItem} className="relative isolate">
        {/* calm mode has no confetti: a soft green glow fades up behind Mistri instead */}
        {reduced ? (
          <m.span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-10 -z-10 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--color-success)_32%,transparent),transparent)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0.45] }}
            transition={{ duration: 1.4, times: [0, 0.4, 1], ease: "easeOut", delay: 0.15 }}
          />
        ) : (
          <Burst distance={110} />
        )}
        <m.div
          initial={{ scale: 0.6, rotate: -8 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 14 }}
        >
          <LiveMascot className="w-32" />
        </m.div>
        {/* the tick draws itself in a badge on Mistri's shoulder */}
        <m.span
          aria-hidden="true"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 16, delay: 0.2 }}
          className="absolute -right-2 bottom-1 flex size-11 items-center justify-center rounded-full bg-success text-white shadow-lg ring-4 ring-card"
        >
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <m.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.38, ease: "easeOut" }} />
          </svg>
        </m.span>
      </m.div>
      <m.p variants={resultItem} className="title mt-4 text-2xl sm:text-3xl">
        {finishedChain ? "All done. Jugaad complete!" : "Your file is ready. Chai time!"}
      </m.p>
      <m.p variants={resultItem} className="mt-1 text-sm text-muted-foreground">
        {result.summary}
      </m.p>
      <SizeSaving result={result} type={type} />
      {finishedChain && (
        <m.p variants={resultItem} className="mt-2 flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-medium text-success">
          <Workflow className="size-3.5" aria-hidden="true" />
          {finishedChain.title}: all {finishedChain.steps.length} steps done, with one upload.
        </m.p>
      )}

      {/* full width, so the preview keeps its own size and centring inside */}
      <m.div variants={resultItem} className="flex w-full flex-col items-center">
        <ResultPreview result={result} />
      </m.div>

      <m.div variants={resultItem} className="mt-5 flex w-full max-w-md items-center gap-3 rounded-2xl border bg-background p-3 text-left">
        <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", categoryStyles[tool.category].tile)}>
          <Download className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{result.fileName}</p>
          <p className="text-xs text-muted-foreground">{formatBytes(result.bytes.length)}</p>
        </div>
      </m.div>

      {chainNext && (
        <m.button
          type="button"
          onClick={() => sendTo(chainNext.slug)}
          variants={nextStepItem}
          className="group mt-5 flex w-full max-w-md items-center gap-3 rounded-2xl bg-primary p-3 text-left text-primary-foreground shadow-lg shadow-primary/25 outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-ring/40 active:scale-[0.98]"
        >
          <ToolIcon icon={chainNext.icon} category={chainNext.category} size="sm" className="bg-white/90" />
          <span className="flex-1">
            <span className="block text-xs opacity-80">
              Next step ({step!.index + 2} of {step!.chain.steps.length})
            </span>
            <span className="block font-semibold">{chainNext.name}</span>
          </span>
          <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
        </m.button>
      )}
      {chainStuck && (
        <m.p variants={resultItem} className="mt-5 flex w-full max-w-md items-start gap-2 rounded-xl bg-warning/15 px-3 py-2.5 text-left text-sm">
          <Workflow className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>
            The next step, {chainStuck.name}, can&apos;t open this{" "}
            {type === "application/zip" ? "ZIP of several files. Run this step with one file to keep going," : "kind of file,"} or
            download the result here.
          </span>
        </m.p>
      )}

      {confirming ? (
        <m.div
          variants={resultItem}
          role="alertdialog"
          aria-labelledby="start-over-question"
          aria-describedby="start-over-detail"
          className="mt-5 w-full max-w-md rounded-2xl border border-warning/40 bg-warning/10 p-3 text-left"
        >
          <p id="start-over-question" className="text-sm font-semibold">
            Start over without downloading?
          </p>
          <p id="start-over-detail" className="text-xs text-muted-foreground">
            Your result isn&apos;t saved anywhere else, so it will be lost.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button className="flex-1" onClick={download} autoFocus>
              <Download />
              Download first
            </Button>
            <Button variant="outline" onClick={onStartOver}>
              Yes, start over
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </div>
        </m.div>
      ) : (
        <m.div key="actions" variants={resultItem} className="mt-5 flex w-full max-w-md flex-col gap-2 sm:flex-row">
          <Button size="lg" variant={chainNext ? "outline" : "default"} className="group flex-1" onClick={download}>
            {downloaded ? <Check /> : <Download className="transition-transform group-hover:translate-y-0.5" />}
            {downloaded ? "Download again" : "Download"}
          </Button>
          <Button
            size="lg"
            variant="outline"
            // a share link lives on the server, so starting over loses nothing
            onClick={() => (downloaded || result.view?.kind === "link" ? onStartOver() : setConfirming(true))}
          >
            <RotateCcw />
            Start over
          </Button>
        </m.div>
      )}
      <p role="status" className="mt-2 min-h-4 text-xs text-muted-foreground">
        {downloaded && `Saved as "${result.fileName}". Look in your Downloads folder.`}
      </p>

      {others.length > 0 && (
        <m.div variants={resultItem} className="mt-8 w-full max-w-md border-t pt-5">
          <p className="text-sm font-semibold">{chainNext ? "Or take it somewhere else" : "Keep going with this file"}</p>
          <p className="text-xs text-muted-foreground">Jugaad Mode: no need to download and upload it again.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {others.map((slug) => {
              const next = getTool(slug)!
              return (
                <li key={slug}>
                  <button
                    type="button"
                    onClick={() => sendTo(slug)}
                    className="group flex w-full items-center gap-3 rounded-xl border bg-background p-2.5 text-left text-sm font-medium outline-none transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/40 active:scale-[0.98]"
                  >
                    <ToolIcon icon={next.icon} category={next.category} size="sm" />
                    <span className="flex-1">{next.name}</span>
                    <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                  </button>
                </li>
              )
            })}
          </ul>
        </m.div>
      )}
    </m.div>
  )
}
