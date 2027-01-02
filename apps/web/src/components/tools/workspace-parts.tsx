"use client"

// Building blocks shared by every tool workspace: getting files in, showing progress,
// and handing the result back to the user.

import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react"
import { animate, m, useMotionValue, useTransform } from "motion/react"
import { ArrowRight, CloudUpload, FolderOpen, Lock, RotateCcw, TriangleAlert, Undo2, X } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
import { Button, buttonVariants } from "@/components/ui/button"
import { Slab } from "@/components/stack/slab"
import { useOffscreenPause } from "@/components/motion/use-offscreen-pause"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"
import { useToolSession } from "@/components/tools/tool-session"
import { useBringIntoView } from "@/hooks/use-bring-into-view"
import { useWindowFileDrop } from "@/hooks/use-window-file-drop"
import { categorySlab, Tray } from "@/components/upload/tray"
import { friendlyError } from "@/lib/errors"
import { receiveHandoffs } from "@/lib/file-handoff"
import { useCatchFocus } from "@/hooks/use-catch-focus"
import { swapPreset } from "@/lib/motion"
import type { ToolResult } from "@/lib/results"
import {
  acceptAttribute,
  acceptLabel,
  acceptsFile,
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

export type { ToolResult }

type JobState =
  /**
   * failure: what went wrong last time, in plain words, with the files and text it was run on. It shows only
   * while those are unchanged, so "Try again" never repeats a job for files that are no longer on screen.
   */
  | { status: "idle"; failure?: { message: string; files: File[]; text: string } }
  /** label: what is happening right now, for jobs with more than one part (a download, then the work) */
  | { status: "working"; progress: number | null; label?: string }
  | { status: "done"; result: ToolResult }

/** A finished result that is put aside while the person changes the settings, with the files it was made from */
interface Kept {
  result: ToolResult
  files: File[]
  text: string
}

/**
 * Runs a tool's work with visible progress, a Cancel button, friendly errors and a result.
 * The work function receives an AbortSignal and a progress callback.
 */
export function useToolJob() {
  const { setFinished, files, text } = useToolSession()
  const [state, setState] = useState<JobState>({ status: "idle" })
  const [kept, setKept] = useState<Kept | null>(null)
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

  type Work = (signal: AbortSignal, onProgress: (fraction: number | null, label?: string) => void) => Promise<ToolResult>
  const lastWork = useRef<Work | null>(null)

  const run = async (work: Work) => {
    lastWork.current = work
    controller.current = new AbortController()
    update({ status: "working", progress: null })
    try {
      const result = await work(controller.current.signal, (progress, label) => update({ status: "working", progress, label }))
      update({ status: "done", result })
      setKept(null)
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
    /** The person changed the result itself: its name, its words, its format */
    changeResult: (result: ToolResult) => setState({ status: "done", result }),
    /** Back to the settings, with the files and every choice as they were. The result is put aside, not thrown away. */
    changeSettings: () => {
      if (state.status !== "done") return
      setKept({ result: state.result, files, text })
      setState({ status: "idle" })
      setFinished(false)
    },
    /** Brings back the result that was put aside, or null when there is none for these files */
    backToResult:
      kept && state.status === "idle" && kept.files === files && kept.text === text
        ? () => {
            setState({ status: "done", result: kept.result })
            setFinished(true)
          }
        : null,
    reset: () => {
      setState({ status: "idle" })
      setKept(null)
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

/** Above the settings after "Change settings": the last result is still there, one press away */
export function KeptResult({ onShow }: { onShow: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted px-4 py-2.5 sm:px-6">
      <p className="min-w-0 text-[0.9375rem]">Change what you like. Your last result is kept until you make a new one.</p>
      <Button variant="outline" size="sm" className="bg-card" onClick={onShow}>
        <Undo2 />
        Back to the result
      </Button>
    </div>
  )
}
