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
import { CountBetween } from "@/components/motion/count-between"
import { Slab } from "@/components/stack/slab"
import { useOffscreenPause } from "@/components/motion/use-offscreen-pause"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"
import { SendOnWhatsApp } from "@/components/tools/send-whatsapp"
import { ToolIcon } from "@/components/tools/tool-icon"
import { useToolSession } from "@/components/tools/tool-session"
import { useBringIntoView } from "@/hooks/use-bring-into-view"
import { useObjectUrlRef } from "@/hooks/use-object-url-ref"
import { useWindowFileDrop } from "@/hooks/use-window-file-drop"
import { categorySlab, Tray } from "@/components/upload/tray"
import { downloadBytes } from "@/lib/download"
import { friendlyError } from "@/lib/errors"
import { handOffFiles, receiveHandoffs } from "@/lib/file-handoff"
import { formatBytes } from "@/lib/format"
import { leaveChain, useChainStep } from "@/lib/jugaad-store"
import { focusSoon, useCatchFocus } from "@/hooks/use-catch-focus"
import { swapPreset } from "@/lib/motion"
import {
  acceptAttribute,
  acceptLabel,
  acceptsFile,
  getTool,
  hasPageLimit,
  maxFileSizeMB,
  fileNoun,
  SERVER_PAGE_LIMIT,
  type CategoryId,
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

/**
 * The tray: the big "drop your file here" area. A muted well with a phantom outline and a drawn tray
 * holding a slab of the tool's kind of file. The slab drops in once as the tray appears, lifts on hover
 * and lifts further while a file is dragged over the page; the outline turns solid in the category's
 * colour (motion-tools.css). Calm mode: the outline and wash change, nothing moves.
 */
export function FileDropzone({ tool, onChoose }: { tool: Tool; onChoose: () => void }) {
  const maxMB = maxFileSizeMB(tool)
  const zone = useFileDragMark<HTMLButtonElement>()
  const noun = fileNoun(tool)
  return (
    <m.button
      ref={zone}
      key="dropzone"
      {...swapPreset}
      type="button"
      onClick={onChoose}
      className="tm-dropzone group relative flex min-h-60 w-full flex-col items-center justify-center gap-4 rounded-xl px-5 py-8 text-center sm:min-h-[280px] sm:gap-5 sm:px-6 sm:py-10"
      style={{ "--tm-cat": `var(--cat-${tool.category})`, "--tm-fill": `var(--fill-${tool.category})` } as React.CSSProperties}
    >
      <svg aria-hidden="true" className="tm-outline">
        <rect x="0.75" y="0.75" rx="7.25" style={{ width: "calc(100% - 1.5px)", height: "calc(100% - 1.5px)" }} />
      </svg>
      <Tray category={tool.category} arrive />
      <span className="flex max-w-full flex-col items-center gap-1.5">
        <span className="type-title block text-balance">
          <span className="sm:hidden">Tap to choose your {noun}</span>
          <span className="hidden sm:inline">Drop your {noun} here</span>
        </span>
        <span className="type-figures block text-balance text-muted-foreground">
          {acceptLabel(tool)} &middot; up to {maxMB} MB{tool.multiple ? " each" : ""}
          {hasPageLimit(tool) && ` · max ${SERVER_PAGE_LIMIT} pages`}
        </span>
      </span>
      <span className={cn(buttonVariants({ variant: "outline", size: "lg" }), "bg-card group-hover:bg-hover")}>
        <FolderOpen />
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
        className="h-1 w-full max-w-40 overflow-hidden bg-muted"
      >
        {/* grows with scaleX (no layout work per frame); calm mode shows it filled straight away */}
        <m.div
          className={cn("h-full w-full origin-left", ratio > 0.8 ? "bg-warning" : "bg-success")}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: percent / 100 }}
          transition={{ duration: 0.56, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
        />
      </div>
      <span className="type-figures shrink-0 text-muted-foreground">of {maxMB} MB</span>
    </div>
  )
}

/** The bar under a workspace: where the file goes on the left, actions on the right */
export function WorkspaceFooter({ tool, children }: { tool: Tool; children: React.ReactNode }) {
  return (
    // On phones the action bar sticks to the bottom of the screen, where the thumb is (Fitts's law):
    // solid card, one hairline on top, no blur, clear of the home indicator. The privacy line is
    // already in the page header there, so the bar stays slim.
    <div
      data-sticky-actions
      className="flex flex-col-reverse gap-3 rounded-b-2xl border-t bg-card p-4 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:rounded-none max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:px-6"
    >
      <p className="flex items-center gap-2 text-sm text-muted-foreground max-sm:hidden">
        {tool.runsOn === "browser" || !tool.live ? (
          <Lock className="size-4 shrink-0 text-success" aria-hidden="true" />
        ) : (
          <CloudUpload className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        {tool.runsOn === "browser"
          ? "Runs in your browser. Your files never leave this device."
          : tool.slug === "share-link"
            ? "Uploaded securely and deleted when the link stops working."
            : tool.live
              ? "Uploaded securely and deleted after 1 hour."
              : "Preview only: nothing is uploaded yet. When it is ready, files are deleted after 1 hour."}
      </p>
      {/* on a 320px phone a long label and a second button may not fit side by side: the main action then
          wraps onto its own full-width line (flex-auto keeps its content width as the basis) */}
      <div className="flex flex-wrap gap-2 sm:flex-nowrap max-sm:[&>button]:min-h-[52px]">{children}</div>
    </div>
  )
}

/**
 * The main action button: primary, 48px (52px and full width on phones). Becoming ready is a 140ms
 * colour change and nothing else. While it can't be pressed, the reason is said under it.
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
    <div className="flex min-w-0 flex-auto flex-col gap-1 sm:flex-none">
      <Button
        size="lg"
        onClick={onClick}
        disabled={!ready}
        aria-describedby={showHint ? hintId : undefined}
        className="group w-full max-sm:h-[52px]"
      >
        {children}
        <ArrowRight className="transition-transform duration-[var(--dur-2)] motion-safe:group-hover:translate-x-[3px]" />
      </Button>
      {showHint && (
        <p id={hintId} className="text-center text-sm text-muted-foreground sm:max-w-64 sm:text-right">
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
 * try again. Read out by screen readers as soon as it appears. Full motion: one small shake (4px,
 * twice, 240ms). Calm: the icon and colour only.
 */
export function JobFailure({ message, onRetry, onDismiss }: { message: string; onRetry: () => void; onDismiss: () => void }) {
  const bringIntoView = useBringIntoView<HTMLDivElement>()
  const reduced = useReducedMotionSafe()
  useCatchFocus()
  return (
    <m.div
      ref={bringIntoView}
      initial={{ opacity: 0 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, x: [0, -4, 4, -4, 4, 0] }}
      exit={{ opacity: 0 }}
      transition={{ opacity: { duration: 0.2 }, x: { duration: 0.24, ease: "linear" } }}
      role="alert"
      data-job-failure
      data-focus-panel
      tabIndex={-1}
      className="tm-failure mx-4 mt-4 flex flex-col gap-3 rounded-md bg-destructive/10 p-4 sm:mx-6 sm:flex-row sm:items-start"
    >
      <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="type-label">That didn&apos;t work.</p>
        <p className="mt-0.5 text-[0.9375rem] text-muted-foreground">{message}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Button onClick={onRetry}>
          <RotateCcw />
          Try again
        </Button>
        <Button variant="ghost" onClick={onDismiss}>
          <X />
          Close
        </Button>
      </div>
    </m.div>
  )
}

/**
 * The progress bar: a 4px hairline track with an ink fill that grows with scaleX (no layout work per
 * frame). Stripes move along the filled part in full motion only. Filling is progress, not decoration,
 * so it updates in calm mode too (without a glide). With no exact progress, a short bar sweeps back
 * and forth (calm mode: the track gently pulses).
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
    const to = Math.min(Math.max(target, 0), 1)
    if (reduced) {
      fill.jump(to)
      return
    }
    const controls = animate(fill, to, { duration: 0.45, ease: [0.16, 1, 0.3, 1] })
    return () => controls.stop()
  }, [fill, known, target, reduced])

  return (
    <div
      ref={track}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress === null ? undefined : Math.round(progress * 100)}
      className="tm-pausable relative h-1 w-full overflow-hidden bg-muted shadow-[inset_0_0_0_1px_var(--input)]"
    >
      {progress === null ? (
        // CSS, so it pauses off screen; calm mode turns it into a pulse across the whole track
        <div className="tm-sweep h-full w-1/3 bg-foreground" />
      ) : (
        <>
          <m.div className="h-full w-full origin-left bg-foreground" style={{ scaleX: fill }} />
          {!reduced && (
            <m.span aria-hidden="true" className="absolute inset-0 overflow-hidden" style={{ clipPath: clip }}>
              <span className="tm-stripes" />
            </m.span>
          )}
        </>
      )}
    </div>
  )
}

/**
 * Shown while a job runs: the file as a slab with a scan line crossing it, the progress, and a way to
 * stop. Full motion: the scan line loops (1.6s, linear) only while the job runs. Calm: a still,
 * highlighted edge.
 */
export function WorkingPanel({
  label,
  progress,
  onCancel,
  category,
  note = "Keep this tab open until it finishes.",
  plural = false,
}: {
  label: string
  progress: number | null
  onCancel: () => void
  /** the tool's category, for the slab's face and spine */
  category?: CategoryId
  /** the line under the progress, e.g. where the file is and when it is deleted */
  note?: string
  /** more than one file is being worked on */
  plural?: boolean
}) {
  const bringIntoView = useBringIntoView<HTMLDivElement>()
  useCatchFocus()
  const scan = useOffscreenPause<HTMLSpanElement>()
  const look = category ? categorySlab[category] : null
  return (
    <m.div
      ref={bringIntoView}
      key="working"
      data-focus-panel
      tabIndex={-1}
      {...swapPreset}
      role="status"
      aria-live="polite"
      className="flex min-h-72 flex-col items-center justify-center gap-6 px-6 py-10 text-center sm:flex-row sm:gap-10 sm:text-left"
    >
      <span aria-hidden="true" className="relative block w-24 shrink-0">
        <Slab
          shape={look?.shape ?? "page"}
          face={look?.face ?? "page-generic"}
          spine={category ?? null}
          style={{ width: 96 }}
        />
        <span ref={scan} className="tm-pausable tm-work-scan" />
      </span>
      <div className="flex w-full max-w-sm min-w-0 flex-col items-center gap-3 sm:items-start">
        <div>
          <p className="type-title">Working on your {plural ? "files" : "file"}&hellip;</p>
          <p className="mt-1 text-[0.9375rem] text-muted-foreground">{label}</p>
        </div>
        <div className="flex w-full items-center gap-3">
          <ProgressTrack label={label} progress={progress} />
          {/* a number as well as the bar: on a slow connection people can see it is still moving */}
          <span className="type-figures w-10 shrink-0 text-right text-muted-foreground" aria-hidden="true">
            {progress !== null && progress < 1 ? `${Math.round(progress * 100)}%` : ""}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {note}
        </p>
        <Button variant="outline" onClick={onCancel}>
          <X />
          Cancel
        </Button>
      </div>
    </m.div>
  )
}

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
      {/* the icons swap: the tick grows in on the default spring (calm mode: they cross-fade) */}
      <span className="relative inline-flex size-3.5" aria-hidden="true">
        <AnimatePresence initial={false}>
          <m.span
            key={copied ? "copied" : "copy"}
            className="absolute inset-0 inline-flex"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.12 } }}
            transition={{ opacity: { duration: 0.14 } }}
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
  const box = "mt-4 w-full max-w-md rounded-md border bg-background text-left"
  switch (view.kind) {
    case "text":
      return (
        <div className={box}>
          <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
            <p className="type-label text-muted-foreground">Text</p>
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
              <span className="type-figures shrink-0 pt-0.5 text-muted-foreground">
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
          <p className="type-title">{view.title}</p>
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
            <code className="type-figures-lg min-w-0 flex-1 truncate rounded-xs bg-muted px-2.5 py-2">{view.url}</code>
            <CopyButton text={view.url} label="Copy link" />
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{view.note}</p>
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
    return <video ref={mediaRef} controls playsInline preload="metadata" className="mt-4 max-h-64 w-full max-w-md rounded-md bg-black" />
  }
  if (type.startsWith("audio/")) {
    return <audio ref={mediaRef} controls preload="metadata" className="mt-4 w-full max-w-md" />
  }
  if (type.startsWith("image/")) {
    // eslint-disable-next-line @next/next/no-img-element -- a temporary local picture, nothing to optimise
    return <img ref={imageRef} alt="Preview of your result" className="mt-4 max-h-64 max-w-full rounded-xs border shadow-print" />
  }
  return null
}

/**
 * The result panel: the one expressive moment of a tool. The parts below the stage come in after the
 * lift-out has started, 30ms apart, as short fades that rise 8px. Calm mode: the same order, as fades.
 */
const resultPanel: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.2, staggerChildren: 0.03, delayChildren: 0.42 } },
  exit: { opacity: 0, transition: { duration: 0.16 } },
}
const resultItem: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { opacity: { duration: 0.2 } } },
}

/** Slab thickness in px from a file's size: thicker files look thicker (rule 1 of the drawings) */
const slabDepth = (bytes: number) => Math.min(20, Math.max(3, 4 + 6 * Math.log10(Math.max(bytes, 1) / 1e4)))

/**
 * When a file came out smaller as the same kind of file (compressing, resizing, merging), how much was
 * saved. Other results (a PDF turned into text) don't compare.
 */
function useSizeSaving(result: ToolResult, type: string) {
  const { files } = useToolSession()
  const given = files.reduce((sum, f) => sum + f.size, 0)
  const after = result.bytes.length
  // the same kind of file on both sides (image to image, PDF to PDF), so the sizes compare fairly
  const family = (mime: string) => (mime === "application/pdf" ? "pdf" : mime.split("/")[0])
  const sameFormat = files.length > 0 && ["pdf", "image", "video", "audio"].includes(family(type)) && files.every((f) => family(f.type) === family(type))
  // 0 = nothing to compare with: a text or a link is not a smaller version of the file
  const before = sameFormat ? given : 0
  const saved = before > 0 ? 1 - after / before : 0
  return { before, after, saved, shows: sameFormat && saved >= 0.05 }
}

/** "4.8 MB [to] 1.2 MB · 74% smaller": the new size counts down from the old one in 600ms (tabular) */
function SizeSaving({ before, after, saved }: { before: number; after: number; saved: number }) {
  return (
    <m.p variants={resultItem} className="type-figures-lg mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-foreground">
      <span className="text-muted-foreground">{formatBytes(before)}</span>
      <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
      <span className="sr-only">to</span>
      <CountBetween from={before} to={after} format={(v) => formatBytes(Math.round(v))} duration={0.6} delay={0.24} />
      <span className="text-muted-foreground" aria-hidden="true">
        &middot;
      </span>
      <span className="font-semibold text-success">{Math.round(saved * 100)}% smaller</span>
    </m.p>
  )
}

/**
 * The lift-out: the file you gave steps back and dims, the result lifts out toward you, its floor
 * shadow firms up, and dimension lines draw beside both, with their real sizes under them. Transform
 * and opacity only; calm mode shows the final state with a 200ms fade.
 */
function ResultStage({ tool, before, after }: { tool: Tool; before: number; after: number }) {
  const reduced = useReducedMotionSafe()
  const look = categorySlab[tool.category]
  const enter = [0.16, 1, 0.3, 1] as const
  const exit = [0.2, 0, 1, 0.9] as const
  // calm: everything starts at its final value and only the stage fades in
  const from = <T,>(start: T, end: T) => (reduced ? end : start)
  return (
    <m.div
      aria-hidden="true"
      className="tm-result-stage"
      initial={{ opacity: reduced ? 0 : 1 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      {before > 0 && (
        <div className="tm-result-slot">
          <m.span
            className="tm-result-shadow"
            initial={{ opacity: from(0.3, 0.1) }}
            animate={{ opacity: 0.1 }}
            transition={{ duration: 0.24, ease: exit }}
          />
          <div className="tm-result-row">
            <m.div
              initial={{ opacity: from(1, 0.4), z: from(0, -24) }}
              animate={{ opacity: 0.4, z: -24 }}
              transition={{ duration: 0.24, ease: exit }}
            >
              <Slab shape={look.shape} face={look.face} thickness={slabDepth(before)} className="tm-result-slab-art" />
            </m.div>
            <DimensionLine reduced={reduced} />
          </div>
          <DimensionLabel label={formatBytes(before)} reduced={reduced} />
        </div>
      )}
      <div className="tm-result-slot">
        <m.span
          className="tm-result-shadow"
          initial={{ opacity: from(0.1, 0.3), scale: from(0.9, 1) }}
          animate={{ opacity: 0.3, scale: 1 }}
          transition={{ duration: 0.42, ease: enter }}
        />
        <m.div
          className="tm-result-row"
          initial={{ z: from(0, 48), y: from(0, -12) }}
          animate={{ z: 48, y: -12 }}
          transition={{ duration: 0.42, ease: enter }}
        >
          <Slab shape={look.shape} face={look.face} spine={tool.category} thickness={slabDepth(after)} className="tm-result-slab-art" />
          <DimensionLine reduced={reduced} strong />
        </m.div>
        <DimensionLabel label={formatBytes(after)} reduced={reduced} strong />
      </div>
    </m.div>
  )
}

/** A drawing's dimension line beside a slab: a vertical rule with end ticks, drawn in 280ms from 240ms */
function DimensionLine({ reduced, strong = false }: { reduced: boolean; strong?: boolean }) {
  return (
    <svg viewBox="0 0 12 100" preserveAspectRatio="none" className={cn("w-3 shrink-0 overflow-visible", strong ? "text-foreground" : "text-leader")}>
      <m.path
        d="M2 2 H10 M6 2 V98 M2 98 H10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
        initial={{ pathLength: reduced ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={reduced ? { duration: 0 } : { duration: 0.28, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
      />
    </svg>
  )
}

/** The size under a slab, in mono; it fades in as its dimension line finishes */
function DimensionLabel({ label, reduced, strong = false }: { label: string; reduced: boolean; strong?: boolean }) {
  return (
    <m.span
      className={cn("type-figures whitespace-nowrap", strong ? "text-foreground" : "text-muted-foreground")}
      initial={{ opacity: reduced ? 1 : 0 }}
      animate={{ opacity: 1 }}
      transition={reduced ? { duration: 0 } : { duration: 0.2, delay: 0.42 }}
    >
      {label}
    </m.span>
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
  /** Tools the result can go into next (a chain, or "Keep going with this file") */
  nextTools?: string[]
  onStartOver: () => void
}) {
  const router = useRouter()
  const bringIntoView = useBringIntoView<HTMLDivElement>()
  useCatchFocus()
  const downloadButton = useRef<HTMLButtonElement>(null)
  const startOverButton = useRef<HTMLButtonElement>(null)
  const type = result.type ?? "application/pdf"
  const step = useChainStep(tool.slug)
  // the last step of a chain ends the chain; remember it to say it is finished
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
  const saving = useSizeSaving(result, type)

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
  // sent to another app: the result is safe there, so starting over needs no warning
  const [shared, setShared] = useState(false)
  const link = result.view?.kind === "link" ? result.view.url : undefined
  // sending on WhatsApp is the whole point of a voice note, so there it is the main button
  const whatsappFirst = tool.slug === "whatsapp-voice-note" && !chainNext
  const send = (
    <SendOnWhatsApp
      file={file}
      link={link}
      text={result.view?.kind === "text" ? result.view.text : undefined}
      primary={whatsappFirst}
      onDownload={download}
      onShared={() => setShared(true)}
    />
  )

  const title = finishedChain
    ? "Chain finished."
    : result.view?.kind === "link"
      ? "Your link is ready."
      : result.view?.kind === "text"
        ? "Your text is ready."
        : type === "application/zip"
          ? "Your files are ready."
          : "Your file is ready."

  return (
    <m.div
      ref={bringIntoView}
      key="done"
      data-focus-panel
      tabIndex={-1}
      variants={resultPanel}
      initial="hidden"
      animate="show"
      exit="exit"
      className="flex flex-col items-center px-4 py-8 text-center sm:px-6"
    >
      {/* a link changes nothing about the file, so there is no result to draw */}
      {result.view?.kind !== "link" && <ResultStage tool={tool} before={saving.before} after={result.bytes.length} />}
      <m.div variants={resultItem} role="status" className="mt-4">
        <p className="type-h3">{title}</p>
        {finishedChain && (
          <p className="mt-1 text-[0.9375rem] text-muted-foreground">
            {finishedChain.title}: all {finishedChain.steps.length} steps done, and you added the file only once.
          </p>
        )}
      </m.div>
      <m.p variants={resultItem} className="mt-1 text-[0.9375rem] text-muted-foreground">
        {result.summary}
      </m.p>
      {saving.shows && <SizeSaving before={saving.before} after={saving.after} saved={saving.saved} />}

      {/* full width, so the preview keeps its own size and centring inside */}
      <m.div variants={resultItem} className="flex w-full flex-col items-center">
        <ResultPreview result={result} />
      </m.div>

      <m.div variants={resultItem} className="mt-5 flex w-full max-w-md items-center gap-3 rounded-md border bg-background p-2.5 text-left">
        <span className="relative shrink-0">
          <ToolIcon icon={tool.icon} category={tool.category} size="sm" />
          <span className="absolute -right-1.5 -bottom-1.5 flex size-5 items-center justify-center rounded-xs bg-foreground text-background">
            <Download className="size-3" aria-hidden="true" />
          </span>
        </span>
        <div className="ml-1 min-w-0 flex-1">
          <p className="type-label truncate">{result.fileName}</p>
          <p className="type-figures text-muted-foreground">{formatBytes(result.bytes.length)}</p>
        </div>
      </m.div>

      {chainNext && (
        <m.div variants={resultItem} className="mt-3 w-full max-w-md">
          <button
            type="button"
            onClick={() => sendTo(chainNext.slug)}
            className="group flex min-h-14 w-full items-center gap-3 rounded-sm bg-primary p-2.5 pr-4 text-left text-primary-foreground transition-[background-color,scale] duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:bg-primary-hover active:duration-[var(--dur-1)] motion-safe:active:scale-[0.98]"
          >
            <ToolIcon icon={chainNext.icon} category={chainNext.category} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="type-figures block opacity-80">
                Next step ({step!.index + 2} of {step!.chain.steps.length})
              </span>
              <span className="block truncate font-semibold">{chainNext.name}</span>
            </span>
            <ArrowRight className="size-5 shrink-0 transition-transform duration-[var(--dur-2)] motion-safe:group-hover:translate-x-[3px]" aria-hidden="true" />
          </button>
        </m.div>
      )}
      {chainStuck && (
        <m.p variants={resultItem} className="mt-3 flex w-full max-w-md items-start gap-2.5 rounded-md bg-warning/10 px-3 py-2.5 text-left text-[0.9375rem]">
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
          className="mt-5 w-full max-w-md rounded-md bg-warning/10 p-3 text-left"
        >
          <p id="start-over-question" className="type-label">
            Start over without downloading?
          </p>
          <p id="start-over-detail" className="text-sm text-muted-foreground">
            Your result isn&apos;t saved anywhere else, so it will be lost.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button
              className="sm:flex-1"
              onClick={() => {
                download()
                focusSoon(downloadButton)
              }}
              autoFocus
            >
              <Download />
              Download first
            </Button>
            <Button variant="outline" onClick={onStartOver}>
              Yes, start over
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setConfirming(false)
                focusSoon(startOverButton)
              }}
            >
              Keep it
            </Button>
          </div>
        </m.div>
      ) : (
        <m.div key="actions" variants={resultItem} className="mt-5 flex w-full max-w-md flex-col gap-2">
          {whatsappFirst && send}
          <Button ref={downloadButton} size="lg" variant={chainNext || whatsappFirst ? "outline" : "default"} className="group" onClick={download}>
            {downloaded ? <Check /> : <Download className="transition-transform duration-[var(--dur-2)] motion-safe:group-hover:translate-y-0.5" />}
            {downloaded ? "Download again" : "Download"}
          </Button>
          {!whatsappFirst && send}
          <Button
            ref={startOverButton}
            size="lg"
            variant="outline"
            // a share link lives on the server, so starting over loses nothing
            onClick={() => (downloaded || shared || link ? onStartOver() : setConfirming(true))}
          >
            <RotateCcw />
            Start over
          </Button>
        </m.div>
      )}
      <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">
        {downloaded ? `Saved as "${result.fileName}". Look in your Downloads folder.` : shared && "Handed to the app you picked."}
      </p>

      {others.length > 0 && (
        <m.div variants={resultItem} className="mt-6 w-full max-w-md text-left">
          <p className="type-label">{chainNext ? "Or take it somewhere else" : "Keep going with this file"}</p>
          <p className="text-sm text-muted-foreground">It goes straight into the next tool. No need to download and add it again.</p>
          <ul className="mt-3 border-t">
            {others.map((slug) => {
              const next = getTool(slug)!
              return (
                <li key={slug} className="border-b">
                  <button
                    type="button"
                    onClick={() => sendTo(slug)}
                    className="group flex min-h-14 w-full items-center gap-3 px-1 py-2 text-left text-[0.9375rem] font-medium transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:bg-hover motion-safe:hover:[--tool-icon-edge:5px]"
                  >
                    <ToolIcon icon={next.icon} category={next.category} size="sm" />
                    <span className="min-w-0 flex-1">{next.name}</span>
                    <ArrowRight className="size-4 shrink-0 text-ink-3 transition-[translate,color] duration-[var(--dur-2)] group-hover:text-foreground motion-safe:group-hover:translate-x-[3px]" aria-hidden="true" />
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
