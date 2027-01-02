"use client"

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react"
import Link from "next/link"
import { AnimatePresence, m } from "motion/react"
import { ArrowRight, RotateCcw } from "lucide-react"
import { cn } from "cn"
import { MoveStack } from "@/components/stack/move-stack"
import type { MoveId } from "@/components/stack/specs"
import { LineHeading } from "@/components/landing/line-heading"
import { ToolIcon } from "@/components/tools/tool-icon"
import { buttonVariants } from "@/components/ui/button"
import { moves, untouchedTools, type Move } from "@/lib/moves"
import { getTool } from "@/lib/tools"

/**
 * "Every tool does one of five things": the five verbs, each with its tools and the media idea
 * behind it (recognition over recall: learn five verbs, not 40 names).
 *
 * Three layouts, chosen by CSS alone so nothing waits for JavaScript and nothing shifts:
 * - full motion, 1024px and wider: a sticky drawing on the left plays the move of the row in the
 *   middle of the screen (an IntersectionObserver picks the row);
 * - full motion, narrower: each row has its own drawing that plays once when half of it is in view,
 *   with a Replay button;
 * - calm: each row shows the drawing before and after, side by side. Nothing moves.
 * The text is the same in all three and is never hidden.
 */
export function FiveMoves() {
  const [active, setActive] = useState(0)
  const rows = useRef<(HTMLLIElement | null)[]>([])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const index = rows.current.indexOf(entry.target as HTMLLIElement)
          if (index >= 0) setActive(index)
        }
      },
      // a line across the middle of the screen: the row crossing it is the one being read. A line, not a
      // band, so two rows are never inside together and scrolling back always switches back
      { rootMargin: "-50% 0px -50% 0px" }
    )
    for (const row of rows.current) if (row) observer.observe(row)
    return () => observer.disconnect()
  }, [])

  return (
    <section id="how" aria-labelledby="how-title" className="section-y">
      <div className="container-page">
        <div className="max-w-3xl">
          <LineHeading id="how-title" lines={["Every tool does", "one of five things."]} />
          <p className="type-lead mt-5">Learn the five and you can find any tool, even one you haven&apos;t used yet.</p>
        </div>

        <div className="mt-12 sm:mt-16 lg:motion-safe:grid lg:motion-safe:grid-cols-12 lg:motion-safe:gap-x-12">
          {/* the sticky drawing (full motion, wide screens only) */}
          <div aria-hidden="true" className="hidden lg:motion-safe:col-span-6 lg:motion-safe:block">
            <div
              className="stk-on-fill sticky top-[93px] h-[calc(100svh-117px)] max-h-190 overflow-clip rounded-md transition-[background-color] duration-[600ms] ease-[var(--ease-move)]"
              style={ground(moves[active].id)}
            >
              <AnimatePresence initial={false}>
                <m.div
                  key={moves[active].id}
                  className="absolute inset-0 p-8 xl:p-12"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] } }}
                  exit={{ opacity: 0, transition: { duration: 0.16, ease: [0.2, 0, 1, 0.9] } }}
                >
                  <MovePlayer move={moves[active].id} size="sticky" threshold={0.35} className="h-full" />
                </m.div>
              </AnimatePresence>
            </div>
          </div>

          <ol className="border-t lg:motion-safe:col-span-6">
            {moves.map((move, index) => (
              <li
                key={move.id}
                ref={(el) => {
                  rows.current[index] = el
                }}
                className="border-b py-10 sm:py-12 lg:motion-safe:flex lg:motion-safe:min-h-[72svh] lg:motion-safe:flex-col lg:motion-safe:justify-center lg:motion-reduce:grid lg:motion-reduce:grid-cols-12 lg:motion-reduce:items-center lg:motion-reduce:gap-x-12"
              >
                {/* full motion, below 1024px: this row's own drawing */}
                <div className="mb-8 motion-reduce:hidden lg:hidden">
                  <RowPlayer move={move} />
                </div>
                {/* calm: before and after, side by side */}
                <CalmPair move={move.id} />
                <MoveText move={move} />
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-10 lg:motion-safe:grid lg:motion-safe:grid-cols-12 lg:motion-safe:gap-x-12">
          <div className="grid gap-3 lg:motion-safe:col-span-6 lg:motion-safe:col-start-7">
            <p className="type-prose text-muted-foreground">
              Two tools leave your file as it is: <ToolLink slug={untouchedTools[0]} plain /> sends it, and{" "}
              <ToolLink slug={untouchedTools[1]} plain /> tells you what it is.
            </p>
            <p className="type-small max-w-[66ch] text-ink-3">
              The drawings on this page use perspective projection and shading: each layer is a flat plane placed in 3D
              space and projected onto your screen.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

function MoveText({ move }: { move: Move }) {
  return (
    <div className="min-w-0 lg:motion-reduce:col-span-6">
      <h3 className="type-h2">{move.verb}.</h3>
      <p className="type-lead mt-3 text-foreground">{move.sentence}</p>
      <ul className="mt-5 flex flex-wrap gap-2" aria-label={`${move.verb} tools`}>
        {move.tools.map((slug) => (
          <li key={slug}>
            <ToolLink slug={slug} />
          </li>
        ))}
      </ul>
      <p className="type-small mt-5 max-w-[60ch] text-muted-foreground">
        <span className="font-semibold text-foreground">How it works.</span> {move.how}
      </p>
    </div>
  )
}

/** Each move plays on its own solid colour, so the page changes colour as you read */
const GROUND: Record<MoveId, string> = {
  "take-apart": "var(--fill-pdf)",
  "lift-out": "var(--fill-video)",
  squeeze: "var(--fill-image)",
  "put-together": "var(--fill-audio)",
  "re-make": "var(--fill-speech)",
}
const ground = (move: MoveId) => ({ "--ground": GROUND[move], backgroundColor: GROUND[move] }) as CSSProperties

/** A tool chip (44px, ToolIcon and name), or with `plain` an inline text link */
function ToolLink({ slug, plain = false }: { slug: string; plain?: boolean }) {
  const tool = getTool(slug)
  if (!tool) return null
  if (plain) {
    return (
      <Link href={`/tools/${slug}`} transitionTypes={["nav-forward"]} className="link-underline font-semibold text-foreground">
        {tool.name}
      </Link>
    )
  }
  return (
    <Link
      href={`/tools/${slug}`}
      transitionTypes={["nav-forward"]}
      className="group flex min-h-11 items-center gap-2 rounded-sm border border-input bg-background py-1.5 pr-3 pl-1.5 text-[0.9375rem] font-medium transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:bg-hover motion-safe:hover:[--tool-icon-edge:5px] motion-safe:focus-visible:[--tool-icon-edge:5px]"
    >
      <ToolIcon icon={tool.icon} category={tool.category} size="sm" />
      {tool.name}
    </Link>
  )
}

/**
 * One move's drawing that plays (before, then after on the next frame) the first time enough of it is
 * in view. `replay()` remounts the drawing at "before", so it snaps back instead of rewinding.
 */
function useMovePlayer(threshold: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [run, setRun] = useState(0)
  const [phase, setPhase] = useState<"before" | "after">("before")
  const frame = useRef(0)

  const play = useCallback(() => {
    cancelAnimationFrame(frame.current)
    setRun((r) => r + 1)
    setPhase("before")
    // two frames: the first paints "before", the second lets the drawing's transition run to "after"
    frame.current = requestAnimationFrame(() => {
      frame.current = requestAnimationFrame(() => setPhase("after"))
    })
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        play()
      },
      { threshold }
    )
    observer.observe(el)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame.current)
    }
  }, [play, threshold])

  return { ref, run, phase, replay: play }
}

function MovePlayer({ move, size, threshold, className }: { move: MoveId; size: "sticky" | "row"; threshold: number; className?: string }) {
  const { ref, run, phase } = useMovePlayer(threshold)
  return (
    <div ref={ref} className={className}>
      <MoveStack key={run} move={move} phase={phase} size={size} />
    </div>
  )
}

function RowPlayer({ move }: { move: Move }) {
  const { ref, run, phase, replay } = useMovePlayer(0.5)
  return (
    <div className="relative">
      <div ref={ref} aria-hidden="true" className="stk-on-fill overflow-clip rounded-md px-3 py-6 [&_.stk-move]:h-60" style={ground(move.id)}>
        <MoveStack key={run} move={move.id} phase={phase} size="row" />
      </div>
      <button
        type="button"
        onClick={replay}
        aria-label={`Replay the ${move.verb.toLowerCase()} drawing`}
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "absolute top-1 right-1 min-h-11 text-on-fill hover:bg-on-fill/10 hover:text-on-fill")}
      >
        <RotateCcw aria-hidden="true" />
        Replay
      </button>
    </div>
  )
}

function CalmPair({ move }: { move: MoveId }) {
  return (
    <div
      aria-hidden="true"
      className="stk-on-fill mb-8 hidden items-center gap-2 overflow-clip rounded-md p-4 max-sm:[&_.stk-bill]:hidden motion-reduce:flex sm:gap-4 sm:p-6 lg:mb-0 lg:motion-reduce:col-span-6"
      style={ground(move)}
    >
      <figure className="min-w-0 flex-1">
        <MoveStack move={move} phase="before" size="row" />
        <figcaption className="type-small mt-2">Before</figcaption>
      </figure>
      <ArrowRight className="size-5 shrink-0" />
      <figure className="min-w-0 flex-1">
        <MoveStack move={move} phase="after" size="row" />
        <figcaption className="type-small mt-2">After</figcaption>
      </figure>
    </div>
  )
}
