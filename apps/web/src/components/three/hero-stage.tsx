"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { ViewTransition, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type DragEvent, type KeyboardEvent } from "react"
import { AnimatePresence, m, useMotionValueEvent, useScroll } from "motion/react"
import { ArrowRight } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { DropOverlay } from "@/components/upload/drop-overlay"
import { LayerStack } from "@/components/stack/layer-stack"
import { StackLabels, type StageAnchor } from "@/components/stack/stack-labels"
import { categoryStacks, toolOutcome } from "@/components/stack/specs"
import { phantomSvg } from "@/components/stack/faces"
import { POSE } from "@/components/stack/pose"
import { useMotionChoice, useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"
import { useWindowFileDrop } from "@/hooks/use-window-file-drop"
import { handOffFiles } from "@/lib/file-handoff"
import { deviceAsksForLessMotion, setMotionChoice } from "@/lib/motion-pref"
import { categories, suggestToolsForFile, toolsInCategory, type CategoryId, type FileKind, type Tool } from "@/lib/tools"
import { cn } from "@/lib/utils"
import { readFileFacts, releaseFacts, thumbnailUrl, type FileFacts } from "./file-facts"
import { setHeroFileOpened } from "./hero-file-store"
import { posters } from "./posters"
import { detectTier, markTierOff } from "./tier"
// Types only: the engine itself (and three.js) arrives through the dynamic import in the gate
import type { DimensionLine, StackEngine } from "./stack-engine"

/* ---------- the file picker in the hero's left column talks to the stage through this ---------- */

const fileListeners = new Set<(file: File) => void>()

function deliverHeroFile(file: File) {
  for (const l of fileListeners) l(file)
}

/** The secondary call to action: "Look inside your own file" (opens the file picker, any type). */
export function HeroFileButton({ className }: { className?: string }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button
        type="button"
        className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 border-[color:var(--hero-input)] bg-transparent", className)}
        onClick={() => input.current?.click()}
      >
        Look inside your own file
      </button>
      <input
        ref={input}
        type="file"
        hidden
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) deliverHeroFile(file)
          e.target.value = ""
        }}
      />
    </>
  )
}

/* ---------- small pieces ---------- */

const INTRO_DONE = "toolbox-stack-intro"
const LINK_NOUN: Record<CategoryId, string> = { pdf: "PDF", video: "video", audio: "audio", image: "image", speech: "speech", utility: "utility" }
const KIND_CATEGORY: Partial<Record<FileKind, CategoryId>> = { pdf: "pdf", image: "image", heic: "image", picture: "image", video: "video", audio: "audio", subtitle: "speech" }

function subscribeWide(cb: () => void) {
  const mql = window.matchMedia("(min-width: 1024px)")
  mql.addEventListener("change", cb)
  return () => mql.removeEventListener("change", cb)
}
const getWide = () => window.matchMedia("(min-width: 1024px)").matches
const getWideServer = () => true

function explodeText(v: number) {
  return v <= 15 ? "Layers together" : v >= 85 ? "Layers apart" : "Layers half apart"
}

interface OpenFile {
  facts: FileFacts
  /** the outcome phantoms behind it (most specific first) */
  shown: Tool[]
  /** the other tools that can work with it, listed under the drawing */
  more: Tool[]
  thumb: string | null
}

/** The tools for a file: the four best ones are drawn as outlines behind it, the rest are listed below */
function outcomeTools(file: File) {
  const all = suggestToolsForFile(file)
  return { shown: all.slice(0, 4), more: all.slice(4) }
}

/* ---------- the stage ---------- */

type Renderer = "poster" | "css"

/**
 * The hero's exploded view: a rendered still (or the CSS stack before posters exist), replaced by the
 * live WebGL scene once the gate opens (full motion, a capable device, idle time and the stage in
 * view). Tabs switch the example file; labels pull layers; the Layers slider and a horizontal drag open
 * and close the stack; a dropped or picked file becomes the front sheet with what it can become
 * behind it.
 */
export function HeroStage() {
  const router = useRouter()
  const calm = useReducedMotionSafe()
  const choice = useMotionChoice()
  const wide = useSyncExternalStore(subscribeWide, getWide, getWideServer)
  const baseId = useId()

  const [tab, setTab] = useState<CategoryId>("pdf")
  const [warm, setWarm] = useState<ReadonlySet<CategoryId>>(() => new Set(["pdf"]))
  const [preview, setPreview] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [engineReady, setEngineReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [engineAnchors, setEngineAnchors] = useState<StageAnchor[] | null>(null)
  const [layersValue, setLayersValue] = useState(100)
  const [dimension, setDimension] = useState<DimensionLine | null>(null)
  const [open, setOpen] = useState<OpenFile | null>(null)
  const [ghost, setGhost] = useState(false)
  const [announce, setAnnounce] = useState("")
  const [heroVisible, setHeroVisible] = useState(true)
  const [skipIdle, setSkipIdle] = useState(false)

  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasHost = useRef<HTMLDivElement>(null)
  const sectionRef = useRef<HTMLElement | null>(null)
  const engineRef = useRef<StackEngine | null>(null)
  const engineSpecRef = useRef<CategoryId | "file">("pdf")
  const tabRef = useRef<CategoryId>("pdf")
  const tabButtons = useRef<(HTMLButtonElement | null)[]>([])
  const openRef = useRef<OpenFile | null>(null)
  const ghostDepth = useRef(0)
  // counts what the person asked for: a slow file read that finishes after a newer choice is dropped
  const request = useRef(0)

  const spec = categoryStacks[tab]
  const toolCount = toolsInCategory(tab).length
  const current = preview ?? selected ?? spec.active
  const full = !calm
  const renderer: Renderer = posters ? "poster" : "css"
  const showCanvas = engineReady && !failed
  const offer = calm && choice === "system" && deviceAsksForLessMotion()

  // The scroll story (A2.1) is measured on the whole hero section
  useEffect(() => {
    sectionRef.current = rootRef.current?.closest("section") ?? null
  }, [])
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end start"] })
  useMotionValueEvent(scrollYProgress, "change", (p) => engineRef.current?.setScrollProgress(p))

  /* ----- the gate and the engine's life ----- */
  useEffect(() => {
    if (!full || failed) return
    const tier = detectTier()
    if (tier === "none") return
    const stage = stageRef.current
    const host = canvasHost.current
    if (!stage || !host) return
    // A fresh canvas for every engine: disposing one ends its WebGL context for good, and Next.js keeps
    // this page's DOM when you leave it, so coming back must not reuse the old canvas.
    const canvas = document.createElement("canvas")
    canvas.className = "block size-full"
    host.append(canvas)

    let cancelled = false
    let idle = !!skipIdle
    let seen = false
    let started = false
    let idleHandle = 0
    let timer = 0

    const start = () => {
      if (started || cancelled || !idle || !seen) return
      started = true
      io.disconnect()
      import("./stack-engine")
        .then(({ mountStackEngine }) => {
          if (cancelled) return null
          let introDone = false
          try {
            introDone = sessionStorage.getItem(INTRO_DONE) === "1"
          } catch {
            introDone = true
          }
          const first = openRef.current ? "file" : tabRef.current
          engineSpecRef.current = first
          return mountStackEngine({
            canvas,
            stage,
            pointerTarget: sectionRef.current ?? stage,
            spec: categoryStacks[tabRef.current],
            mode: "live",
            tier,
            composition: window.matchMedia("(min-width: 1024px)").matches ? "wide" : "narrow",
            motion: "full",
            intro: !introDone && !openRef.current,
            onReady: () => {
              if (!cancelled) setEngineReady(true)
            },
            onFallback: (reason) => {
              markTierOff(reason === "context-lost" ? "lost" : reason)
              engineRef.current = null
              if (!cancelled) {
                setEngineReady(false)
                setFailed(true)
                setEngineAnchors(null)
              }
            },
            onAnchors: (a) => {
              if (!cancelled) setEngineAnchors(a.map((p) => ({ x: p.x, y: p.y })))
            },
            onExplode: (v) => {
              if (!cancelled) setLayersValue(Math.round(v * 100))
            },
            onDimension: (line) => {
              if (!cancelled) setDimension(line.visible ? line : null)
            },
          })
        })
        .then((engine) => {
          if (!engine) return
          if (cancelled) {
            engine.dispose()
            return
          }
          engineRef.current = engine
          // the person may have opened a file or changed tab while the engine loaded
          const file = openRef.current
          if (file) {
            engineSpecRef.current = "file"
            void engine.openFile({ facts: file.facts, phantoms: file.shown.length, accent: KIND_CATEGORY[file.facts.kind ?? "any"] ?? null })
          } else if (engineSpecRef.current !== tabRef.current) {
            engineSpecRef.current = tabRef.current
            engine.setSpec(categoryStacks[tabRef.current], "instant")
          }
        })
        .catch(() => {
          if (!cancelled) setFailed(true)
        })
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          seen = true
          start()
        }
      },
      { threshold: 0.01 }
    )
    io.observe(stage)
    if (!idle) {
      if (typeof window.requestIdleCallback === "function") {
        idleHandle = window.requestIdleCallback(
          () => {
            idle = true
            start()
          },
          { timeout: 2000 }
        )
      } else {
        timer = window.setTimeout(() => {
          idle = true
          start()
        }, 600)
      }
    }

    return () => {
      cancelled = true
      io.disconnect()
      if (idleHandle) window.cancelIdleCallback(idleHandle)
      if (timer) window.clearTimeout(timer)
      engineRef.current?.dispose()
      engineRef.current = null
      canvas.remove()
      setEngineReady(false)
      setEngineAnchors(null)
      setDimension(null)
      setLayersValue(100)
    }
  }, [full, failed, skipIdle])

  // composition follows the breakpoint
  useEffect(() => {
    engineRef.current?.setComposition(wide ? "wide" : "narrow")
  }, [wide, engineReady])

  // the example file follows the tab
  useEffect(() => {
    tabRef.current = tab
    const engine = engineRef.current
    if (!engine || open || engineSpecRef.current === tab) return
    engineSpecRef.current = tab
    engine.setSpec(categoryStacks[tab], "swap")
  }, [tab, open, engineReady])

  // label hover / focus / tap pulls a layer
  useEffect(() => {
    if (open) return
    engineRef.current?.setActive(preview ?? selected)
  }, [preview, selected, open, engineReady])

  // the band's tint follows the example (or the file's kind); the section crossfades it in CSS
  useEffect(() => {
    const section = rootRef.current?.closest("section")
    if (!section) return
    const cat = open ? (KIND_CATEGORY[open.facts.kind ?? "any"] ?? null) : tab
    if (cat) section.style.setProperty("--hero-tint", `var(--tint-${cat})`)
    else section.style.removeProperty("--hero-tint")
  }, [tab, open])

  // the hero's visibility decides whether a window drag shows the full-page overlay
  useEffect(() => {
    const el = rootRef.current?.closest("section")
    if (!el) return
    const io = new IntersectionObserver((entries) => setHeroVisible(entries.some((e) => e.isIntersecting && e.intersectionRatio > 0.25)), {
      threshold: [0, 0.25, 0.5],
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  /* ----- your file ----- */
  const openFile = useCallback(
    async (file: File) => {
      const mine = ++request.current
      const facts = await readFileFacts(file)
      const thumb = mine === request.current && facts.thumbnail ? await thumbnailUrl(facts.thumbnail) : null
      if (mine !== request.current) {
        releaseFacts(facts)
        if (thumb) URL.revokeObjectURL(thumb)
        return
      }
      const { shown, more } = outcomeTools(file)
      const count = shown.length + more.length
      const prev = openRef.current
      if (prev) {
        releaseFacts(prev.facts)
        if (prev.thumb) URL.revokeObjectURL(prev.thumb)
      }
      const next: OpenFile = { facts, shown, more, thumb }
      openRef.current = next
      setOpen(next)
      setGhost(false)
      setSelected(null)
      setPreview(null)
      setHeroFileOpened(true)
      setAnnounce(`Opened ${facts.name} on this device. ${count} ${count === 1 ? "tool" : "tools"} can work with it.`)
      const engine = engineRef.current
      if (engine) {
        engineSpecRef.current = "file"
        engine.setGhost(false)
        void engine.openFile({ facts, phantoms: shown.length, accent: KIND_CATEGORY[facts.kind ?? "any"] ?? null })
      }
      const section = rootRef.current?.closest("section")
      if (section) {
        const r = section.getBoundingClientRect()
        if (r.bottom < 120 || r.top > window.innerHeight - 120) section.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" })
      }
    },
    [calm]
  )

  useEffect(() => {
    const listener = (file: File) => void openFile(file)
    fileListeners.add(listener)
    return () => {
      fileListeners.delete(listener)
    }
  }, [openFile])

  // free the file's picture when the hero goes away (the page may be kept and shown again: then it
  // must come back with the example, not with a picture that no longer exists)
  useEffect(
    () => () => {
      request.current++
      const prev = openRef.current
      if (prev) {
        releaseFacts(prev.facts)
        if (prev.thumb) URL.revokeObjectURL(prev.thumb)
      }
      openRef.current = null
      setOpen(null)
      setAnnounce("")
      setHeroFileOpened(false)
    },
    []
  )

  const dragging = useWindowFileDrop((files) => {
    ghostDepth.current = 0
    if (files[0]) void openFile(files[0])
  })

  const closeFile = () => {
    request.current++
    const prev = openRef.current
    if (prev) {
      releaseFacts(prev.facts)
      if (prev.thumb) URL.revokeObjectURL(prev.thumb)
    }
    openRef.current = null
    setOpen(null)
    setLayersValue(100)
    setHeroFileOpened(false)
    setAnnounce("")
    const engine = engineRef.current
    if (engine) {
      engineSpecRef.current = tab
      engine.setSpec(categoryStacks[tab], "swap")
    }
  }

  const useTool = (tool: Tool) => {
    const file = openRef.current?.facts.file
    if (!file) return
    handOffFiles(tool.slug, [file])
    router.push(`/tools/${tool.slug}`, { transitionTypes: ["nav-forward"] })
  }

  const onStageDrag = (e: DragEvent<HTMLDivElement>, enter: boolean) => {
    // a dragged link or selected text is not a file
    if (!e.dataTransfer.types.includes("Files")) return
    ghostDepth.current = Math.max(0, ghostDepth.current + (enter ? 1 : -1))
    const on = ghostDepth.current > 0
    setGhost(on)
    engineRef.current?.setGhost(on)
  }

  /* ----- tabs ----- */
  const ids = categories.map((c) => c.id)
  const selectTab = (id: CategoryId, focus = false) => {
    request.current++
    if (open) closeFile()
    setTab(id)
    setSelected(null)
    setPreview(null)
    setLayersValue(100)
    setWarm((w) => (w.has(id) ? w : new Set([...w, id])))
    if (focus) tabButtons.current[ids.indexOf(id)]?.focus()
  }
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = -1
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (index + 1) % ids.length
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (index - 1 + ids.length) % ids.length
    else if (e.key === "Home") next = 0
    else if (e.key === "End") next = ids.length - 1
    if (next < 0) return
    e.preventDefault()
    selectTab(ids[next], true)
  }
  // for buttons that remove themselves: the selected tab takes the keyboard focus
  const focusTab = () => requestAnimationFrame(() => tabButtons.current[ids.indexOf(tab)]?.focus({ preventScroll: true }))
  const warmTab = (id: CategoryId) => setWarm((w) => (w.has(id) ? w : new Set([...w, id])))

  /* ----- what the stage shows ----- */
  const posterSet = posters
  const posterAnchors = posterSet ? posterSet[tab][wide ? "wide" : "narrow"].anchors : null
  const anchors = engineReady && engineAnchors ? engineAnchors : posterAnchors
  const panelId = `${baseId}-panel`
  const fileCategory = open ? (KIND_CATEGORY[open.facts.kind ?? "any"] ?? null) : null
  const caption = ghost
    ? "Let go to look inside it. Nothing is uploaded."
    : open
      ? "Read on this device. Nothing was uploaded."
      : spec.caption

  return (
    <div ref={rootRef} className="relative" data-cat={open ? (fileCategory ?? undefined) : tab}>
      <p role="status" className="sr-only">
        {announce}
      </p>
      <DropOverlay active={dragging && !heroVisible} title="Drop it to look inside" description="Nothing is uploaded. It opens on this device." />

      {/* The drawing. Decorative: every word in it is repeated in the labels and the caption. */}
      <ViewTransition name={open ? undefined : `category-${tab}`} share="morph" default="none">
        <div
          ref={stageRef}
          className={cn(
            "relative mx-auto aspect-[10/9] w-full max-w-[578px] touch-pan-y select-none lg:aspect-[3/2] lg:max-w-none",
            renderer === "css" && !open && !showCanvas && "aspect-auto lg:aspect-auto"
          )}
          onDragEnter={(e) => onStageDrag(e, true)}
          onDragLeave={(e) => onStageDrag(e, false)}
          onDrop={() => {
            ghostDepth.current = 0
            setGhost(false)
            engineRef.current?.setGhost(false)
          }}
        >
          <div aria-hidden="true" className="absolute inset-0">
            {open ? (
              !showCanvas && <FileStackCss open={open} wide={wide} ghost={ghost} />
            ) : posterSet ? (
              ids.map((id) =>
                warm.has(id) || id === tab ? (
                  <picture
                    key={id}
                    className={cn(
                      "absolute inset-0 transition-opacity duration-200 ease-[var(--ease-ui)]",
                      id === tab && !showCanvas ? "opacity-100" : "opacity-0"
                    )}
                  >
                    <source media="(min-width: 1024px)" srcSet={posterSet[id].wide.src} width={posterSet[id].wide.width} height={posterSet[id].wide.height} />
                    <img
                      src={posterSet[id].narrow.src}
                      width={posterSet[id].narrow.width}
                      height={posterSet[id].narrow.height}
                      alt=""
                      decoding="async"
                      fetchPriority={id === "pdf" ? "high" : "auto"}
                      loading={id === "pdf" ? "eager" : "lazy"}
                      className="size-full"
                    />
                  </picture>
                ) : null
              )
            ) : null}
            <div
              ref={canvasHost}
              className={cn(
                "absolute inset-0 transition-opacity duration-300 ease-[var(--ease-ui)]",
                showCanvas ? "opacity-100" : "opacity-0"
              )}
            />
            <AnimatePresence>{dimension && <Dimension key="dim" line={dimension} label={spec.totalLabel} />}</AnimatePresence>
          </div>
          {/* Before posters exist (and with no WebGL), the CSS drawing stands in, labels included */}
          {renderer === "css" && !open && !showCanvas && (
            <LayerStack spec={spec} size="hero" labels="leaders" active={preview ?? selected} className="relative" />
          )}
        </div>
      </ViewTransition>

      {/* Tabs: the example files */}
      <div
        role="tablist"
        aria-label="Example files"
        className="mt-5 grid grid-cols-3 gap-2 sm:mx-auto sm:flex sm:max-w-[578px] sm:flex-wrap lg:max-w-none"
      >
        {categories.map((c, i) => {
          const on = c.id === tab && !open
          return (
            <button
              key={c.id}
              ref={(el) => {
                tabButtons.current[i] = el
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${c.id}`}
              aria-selected={c.id === tab}
              aria-controls={panelId}
              tabIndex={c.id === tab ? 0 : -1}
              onClick={() => selectTab(c.id)}
              onKeyDown={(e) => onTabKey(e, i)}
              onPointerEnter={() => warmTab(c.id)}
              onFocus={() => warmTab(c.id)}
              className={cn(
                "type-label min-h-11 rounded-sm border px-3.5 transition-colors duration-150 sm:flex-1",
                on
                  ? "border-foreground bg-foreground text-background"
                  : "border-[color:var(--hero-input)] text-foreground hover:bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]"
              )}
            >
              {c.shortName}
            </button>
          )
        })}
      </div>

      <div role="tabpanel" id={panelId} aria-labelledby={`${baseId}-tab-${tab}`} className="mt-4">
        {open ? (
          <FilePanel
            open={open}
            anchors={engineReady ? engineAnchors : null}
            wide={wide}
            onUse={useTool}
            onClose={() => {
              closeFile()
              focusTab()
            }}
          />
        ) : (
          renderer === "poster" || showCanvas ? (
            <>
              {/* leader column over the stage's right 38% (≥1024px); the same labels as a list below */}
              <div className="pointer-events-none absolute inset-x-0 top-0 hidden aspect-[3/2] lg:block">
                <StackLabels
                  spec={spec}
                  mode="leaders"
                  current={current}
                  selected={selected}
                  anchors={anchors ?? undefined}
                  onPreview={setPreview}
                  onSelect={(i) => setSelected((s) => (s === i ? null : i))}
                />
              </div>
              <StackLabels
                spec={spec}
                mode="list"
                current={current}
                selected={selected}
                onPreview={setPreview}
                onSelect={(i) => setSelected((s) => (s === i ? null : i))}
                className="lg:hidden"
              />
            </>
          ) : null
        )}

        <p className="type-figures mt-3 text-muted-foreground" aria-live="off">
          {open ? open.facts.line : caption}
        </p>
        {open && <p className="type-small mt-1 text-muted-foreground">{caption}</p>}

        {!open && (
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Link
              href={`/category/${tab}`}
              transitionTypes={["nav-forward"]}
              className="group type-label inline-flex min-h-11 items-center gap-2 self-start text-foreground underline decoration-[color:var(--hero-input)] underline-offset-4 hover:decoration-foreground"
            >
              See the {toolCount} {LINK_NOUN[tab]} tools
              <ArrowRight aria-hidden="true" className="size-4 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:translate-x-0.5" />
            </Link>
            {showCanvas && full && (
              <label className="type-small flex min-h-11 items-center gap-3 text-muted-foreground">
                <span className="type-label text-foreground">Layers</span>
                <span aria-hidden="true">Together</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={layersValue}
                  aria-valuetext={explodeText(layersValue)}
                  onChange={(e) => {
                    const v = Number(e.target.value)
                    setLayersValue(v)
                    engineRef.current?.setExplode(v / 100, "spring")
                  }}
                  className="h-11 w-36 cursor-pointer accent-[color:var(--foreground)]"
                />
                <span aria-hidden="true">Apart</span>
              </label>
            )}
          </div>
        )}

        {offer && !open && (
          <div className="mt-5 flex flex-col gap-3 border-t border-[color:var(--hero-input)]/40 pt-4 sm:flex-row sm:items-center">
            <p className="type-small text-muted-foreground sm:flex-1">This drawing moves when animations are on.</p>
            <div className="flex gap-2">
              <button
                type="button"
                className={cn(buttonVariants({ variant: "default", size: "default" }), "min-h-11")}
                onClick={() => {
                  setSkipIdle(true)
                  setMotionChoice("full")
                  focusTab()
                }}
              >
                Turn on animations
              </button>
              <button
                type="button"
                className={cn(buttonVariants({ variant: "outline", size: "default" }), "min-h-11 border-[color:var(--hero-input)] bg-transparent")}
                onClick={() => {
                  setMotionChoice("calm")
                  focusTab()
                }}
              >
                Keep it still
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ---------- the intro's dimension line ---------- */

function Dimension({ line, label }: { line: DimensionLine; label: string }) {
  const ax = line.a.x * 100
  const ay = line.a.y * 100
  const bx = line.b.x * 100
  const by = line.b.y * 100
  return (
    <m.div
      className="absolute inset-0"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.12, ease: "linear" } }}
      exit={{ opacity: 0, transition: { duration: 0.16, ease: "linear" } }}
    >
      <svg className="absolute inset-0 size-full overflow-visible text-foreground" aria-hidden="true">
        <line x1={`${ax}%`} y1={`${ay}%`} x2={`${bx}%`} y2={`${by}%`} stroke="currentColor" strokeWidth="1" />
        <circle cx={`${ax}%`} cy={`${ay}%`} r="2.5" fill="currentColor" />
        <circle cx={`${bx}%`} cy={`${by}%`} r="2.5" fill="currentColor" />
      </svg>
      <span
        className="type-figures absolute -translate-x-1/2 translate-y-2 text-foreground"
        style={{ left: `${(ax + bx) / 2}%`, top: `${Math.max(ay, by)}%` }}
      >
        {label}
      </span>
    </m.div>
  )
}

/* ---------- your file, as words ---------- */

function FilePanel({
  open,
  anchors,
  wide,
  onUse,
  onClose,
}: {
  open: OpenFile
  anchors: StageAnchor[] | null
  wide: boolean
  onUse: (tool: Tool) => void
  onClose: () => void
}) {
  const onlyShare = open.shown.length === 1 && open.shown[0].slug === "share-link"
  const items = (
    <ol aria-label="What this file can become" className="flex flex-col gap-1">
      {open.shown.map((tool) => (
        <li key={tool.slug}>
          <button
            type="button"
            onClick={() => onUse(tool)}
            className="group type-label flex min-h-11 w-full items-center gap-3 rounded-sm px-2 text-left text-foreground hover:bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]"
          >
            <span aria-hidden="true" className="h-3 w-4 shrink-0 border border-dashed border-[color:var(--hero-leader)]" />
            <span className="flex-1">
              {toolOutcome[tool.slug] ?? tool.name} · {tool.name}
            </span>
            <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:translate-x-0.5" />
          </button>
        </li>
      ))}
    </ol>
  )
  return (
    <div>
      {/* on wide screens with the live scene, the outcomes stand in the stage's label column */}
      {wide && anchors ? (
        <div className="pointer-events-none absolute inset-x-0 top-0 hidden aspect-[3/2] lg:block">
          <div className="pointer-events-auto absolute top-1/2 right-0 left-[64%] -translate-y-1/2">{items}</div>
        </div>
      ) : null}
      <div className={cn(wide && anchors && "lg:hidden")}>{items}</div>
      {onlyShare && (
        <p className="type-small mt-2 text-muted-foreground">
          Toolbox has no tool that changes this kind of file yet. Temporary Share Link can still send it.
        </p>
      )}
      {open.more.length > 0 && (
        <div className="mt-2">
          <p id="hero-more-tools" className="type-label text-foreground">
            More tools for this file
          </p>
          <ul aria-labelledby="hero-more-tools" className="mt-2 flex flex-wrap gap-2">
            {open.more.map((tool) => (
              <li key={tool.slug}>
                <button
                  type="button"
                  onClick={() => onUse(tool)}
                  className="type-label min-h-11 rounded-sm border border-[color:var(--hero-input)] px-3 text-foreground transition-colors duration-150 hover:bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]"
                >
                  {tool.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <button
        type="button"
        onClick={onClose}
        className={cn(buttonVariants({ variant: "outline", size: "default" }), "mt-4 min-h-11 border-[color:var(--hero-input)] bg-transparent")}
      >
        Show the example again
      </button>
    </div>
  )
}

/* ---------- your file, as a CSS drawing (no WebGL, or before it loads) ---------- */

function FileStackCss({ open, wide, ghost }: { open: OpenFile; wide: boolean; ghost: boolean }) {
  const { facts } = open
  // page-sized drawing units: the front sheet's height is 56% of the stage on phones, 62% beside the labels
  const unitH = `${wide ? 62 : 56}cqh`
  const aspect = facts.faceW / facts.faceH
  const gapPct = 0.4
  const n = open.shown.length
  // shapes only, no user text: the dash-double-dot outline in the hero's leader colour
  const phantom = phantomSvg(300, Math.round(300 / aspect), "currentColor", 1.5)
  return (
    <div
      className="absolute inset-0 [container-type:size]"
      style={{ perspective: `calc(100cqh * ${POSE.cssPerspectiveFactor})` }}
    >
      <div
        className="absolute top-[56%] left-1/2 lg:left-[31%]"
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(-${POSE.elevDeg}deg) rotateY(${POSE.rotYDeg}deg) translateZ(calc(${unitH} * ${(n * gapPct) / 2}))`,
        }}
      >
        {open.shown.map((tool, k) => {
          const i = k + 1
          return (
            <div
              key={tool.slug}
              className="absolute text-[color:var(--hero-leader)] [&>svg]:size-full"
              dangerouslySetInnerHTML={{ __html: phantom }}
              style={{
                height: unitH,
                aspectRatio: `${aspect}`,
                transform: `translate(-50%, -50%) translateZ(calc(${unitH} * ${-(i + (ghost ? 1 : 0)) * gapPct}))`,
              }}
            />
          )
        })}
        <div
          className="absolute overflow-hidden bg-[color:var(--paper)] shadow-[inset_0_0_0_1px_var(--paper-line)]"
          style={{
            height: unitH,
            aspectRatio: `${aspect}`,
            transform: `translate(-50%, -50%) translateZ(calc(${unitH} * ${ghost ? -gapPct : 0}))`,
          }}
        >
          {open.thumb ? (
            // eslint-disable-next-line @next/next/no-img-element -- an object URL of the person's own picture
            <img src={open.thumb} alt="" className="size-full object-cover" />
          ) : (
            <div className="flex size-full flex-col justify-center gap-2 p-[10%] text-on-fill">
              <span className="font-display text-[clamp(1.5rem,7cqh,3.5rem)] leading-none font-bold">{facts.typeLabel.slice(0, 5)}</span>
              <span className="type-small line-clamp-2 break-all text-on-fill/70">{facts.name}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
