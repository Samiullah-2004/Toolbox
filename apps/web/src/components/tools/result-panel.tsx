"use client"

// The panel a tool ends on: what came out, ways to change it, and where it can go next.

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { m, type Variants } from "motion/react"
import { ArrowRight, Check, Download, RotateCcw, SlidersHorizontal, Workflow } from "lucide-react"
import { cn } from "cn"
import { CountBetween } from "@/components/motion/count-between"
import { Slab } from "@/components/stack/slab"
import { ComparePictures } from "@/components/tools/compare"
import { CopyButton, CuesResult, FileName, TextResult, ZipContents } from "@/components/tools/result-editors"
import { SendOnWhatsApp } from "@/components/tools/send-whatsapp"
import { ToolIcon } from "@/components/tools/tool-icon"
import { useToolSession } from "@/components/tools/tool-session"
import { Button } from "@/components/ui/button"
import { categorySlab } from "@/components/upload/tray"
import { useBringIntoView } from "@/hooks/use-bring-into-view"
import { focusSoon, useCatchFocus } from "@/hooks/use-catch-focus"
import { useObjectUrlRef } from "@/hooks/use-object-url-ref"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"
import { downloadBytes } from "@/lib/download"
import { handOffFiles } from "@/lib/file-handoff"
import { formatBytes } from "@/lib/format"
import { readImageInfo } from "@/lib/image/image"
import { leaveChain, useChainStep } from "@/lib/jugaad-store"
import { wordsOf, type ResultView, type ToolResult } from "@/lib/results"
import { acceptsFile, detectKind, getTool, type Tool } from "@/lib/tools"

/** Facts and links, shown on the page before downloading */
function FactsView({ view }: { view: Extract<ResultView, { kind: "facts" }> }) {
  return (
    <div className="mt-4 w-full max-w-md rounded-md border bg-background p-4 text-left">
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
}

function LinkView({ view }: { view: Extract<ResultView, { kind: "link" }> }) {
  return (
    <div className="mt-4 w-full max-w-md rounded-md border bg-background p-3 text-left">
      <div className="flex items-center gap-2">
        <code className="type-figures-lg min-w-0 flex-1 truncate rounded-xs bg-muted px-2.5 py-2">{view.url}</code>
        <CopyButton text={view.url} label="Copy link" />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{view.note}</p>
    </div>
  )
}

/** What the result looks like, with whatever can be changed about it right here */
function ResultPreview({ result, onChange }: { result: ToolResult; onChange: (result: ToolResult) => void }) {
  const { files } = useToolSession()
  const type = result.type ?? ""
  const { bytes, view } = result
  const blob = useMemo(() => new Blob([bytes as BlobPart], { type }), [bytes, type])

  if (view?.kind === "text") return <TextResult text={view.text} result={result} onChange={onChange} />
  if (view?.kind === "cues") {
    // the recording the words came from, so a line can be checked by ear
    const recording = files.length === 1 && /^(audio|video)\//.test(files[0].type) ? files[0] : undefined
    return <CuesResult cues={view.cues} format={view.format} formats={view.formats} recording={recording} result={result} onChange={onChange} />
  }
  if (view?.kind === "facts") return <FactsView view={view} />
  if (view?.kind === "link") return <LinkView view={view} />
  if (type === "application/zip") return <ZipContents bytes={bytes} />
  if (type.startsWith("image/")) return <PicturePreview blob={blob} before={files.length === 1 && detectKind(files[0]) === "image" ? files[0] : undefined} />
  if (type.startsWith("video/") || type.startsWith("audio/")) return <PlayerPreview blob={blob} video={type.startsWith("video/")} />
  return null
}

function PlayerPreview({ blob, video }: { blob: Blob; video: boolean }) {
  const ref = useObjectUrlRef<HTMLMediaElement>(blob)
  return video ? (
    <video ref={ref} controls playsInline preload="metadata" className="mt-4 max-h-64 w-full max-w-md rounded-md bg-black" />
  ) : (
    <audio ref={ref} controls preload="metadata" className="mt-4 w-full max-w-md" />
  )
}

/** A picture result. When it has the shape of the picture it came from, the two can be compared. */
function PicturePreview({ blob, before }: { blob: Blob; before?: File }) {
  const ref = useObjectUrlRef<HTMLImageElement>(blob)
  const [comparable, setComparable] = useState(false)
  useEffect(() => {
    if (!before) return
    let current = true
    Promise.all([readImageInfo(before), readImageInfo(blob)])
      .then(([a, b]) => current && setComparable(Math.abs(Math.log(a.width / a.height / (b.width / b.height))) < 0.02))
      .catch(() => {})
    return () => {
      current = false
    }
  }, [before, blob])

  if (before && comparable) return <ComparePictures before={before} after={blob} className="mt-4 max-w-xl" />
  return (
    <span className="tm-checker mt-4 inline-block max-w-full rounded-xs border shadow-print">
      {/* eslint-disable-next-line @next/next/no-img-element -- a temporary local picture, nothing to optimise */}
      <img ref={ref} alt="Preview of your result" className="max-h-72 max-w-full" />
    </span>
  )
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
  onChange,
  onSettings,
  onStartOver,
}: {
  tool: Tool
  result: ToolResult
  /** Tools the result can go into next (a chain, or "Keep going with this file") */
  nextTools?: string[]
  /** The person changed the result: its name, its words or its format */
  onChange: (result: ToolResult) => void
  /** Back to the tool's settings, with the file and every choice kept. Left out when there is nothing to go back to. */
  onSettings?: () => void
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
  const { bytes, fileName, handOff } = result
  const file = useMemo(() => handOff ?? new File([bytes as BlobPart], fileName, { type }), [handOff, bytes, fileName, type])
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
  // (this very version: after another edit, the new words are not saved yet)
  const [saved, setSaved] = useState<ToolResult | null>(null)
  const downloaded = saved === result
  const [confirming, setConfirming] = useState(false)
  const download = () => {
    downloadBytes(result.bytes, result.fileName, type)
    setSaved(result)
    setConfirming(false)
  }
  // sent to another app: the result is safe there, so starting over needs no warning
  const [sharedResult, setSharedResult] = useState<ToolResult | null>(null)
  const shared = sharedResult === result
  const link = result.view?.kind === "link" ? result.view.url : undefined
  // sending on WhatsApp is the whole point of a voice note, so there it is the main button
  const whatsappFirst = tool.slug === "whatsapp-voice-note" && !chainNext
  const send = (
    <SendOnWhatsApp
      file={file}
      link={link}
      text={wordsOf(result)}
      primary={whatsappFirst}
      onDownload={download}
      onShared={() => setSharedResult(result)}
    />
  )

  const title = finishedChain
    ? "Chain finished."
    : result.view?.kind === "link"
      ? "Your link is ready."
      : result.view?.kind === "text" || (result.view?.kind === "cues" && !result.view.formats.includes("srt"))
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
        <ResultPreview result={result} onChange={onChange} />
      </m.div>

      <m.div variants={resultItem} className="mt-5 flex w-full max-w-md items-center gap-3 rounded-md border bg-background p-2.5 text-left">
        <span className="relative shrink-0">
          <ToolIcon icon={tool.icon} category={tool.category} size="sm" />
          <span className="absolute -right-1.5 -bottom-1.5 flex size-5 items-center justify-center rounded-xs bg-foreground text-background">
            <Download className="size-3" aria-hidden="true" />
          </span>
        </span>
        <span className="ml-1 flex min-w-0 flex-1 items-center gap-2">
          <FileName result={result} onChange={onChange} />
        </span>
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
          <div className="grid grid-cols-1 gap-2 min-[25rem]:grid-flow-col min-[25rem]:auto-cols-fr min-[25rem]:grid-cols-none">
            {onSettings && (
              <Button size="lg" variant="outline" onClick={onSettings}>
                <SlidersHorizontal />
                Change settings
              </Button>
            )}
            <Button
              ref={startOverButton}
              size="lg"
              variant={onSettings ? "ghost" : "outline"}
              // a share link lives on the server, so starting over loses nothing
              onClick={() => (downloaded || shared || link ? onStartOver() : setConfirming(true))}
            >
              <RotateCcw />
              Start over
            </Button>
          </div>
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
