"use client"

import Link from "next/link"
import { useCallback, useLayoutEffect, useRef, useState } from "react"
import { tools } from "@/lib/tools"
import type { StackSpec } from "./specs"

/** A leader dot's position, as fractions of the stage box. */
export interface StageAnchor {
  x: number
  y: number
}

export interface StackLabelsProps {
  spec: StackSpec
  /** "leaders": a label column with ISO leader lines (use it at ≥1024px); "list": an ordered list */
  mode: "leaders" | "list"
  /** the layer currently drawn as active; "all" = the whole file; null = none */
  current: number | "all" | null
  /** the layer the person chose by click or tap (what "pressed" means); null when none is chosen */
  selected?: number | null
  /** the leader dot of each layer, as stage fractions (leaders mode) */
  anchors?: readonly (StageAnchor | null)[]
  /** a layer is previewed (hover or focus); null when the pointer or focus leaves */
  onPreview?: (index: number | null) => void
  /** a layer is chosen (click or tap) */
  onSelect?: (index: number) => void
  /** the layer whose note is shown (default: the spec's active layer) */
  noteLayer?: number
  /** labels that only repeat what the page already says: hidden from assistive tech, no tab stops */
  decorative?: boolean
  /** left edge of the label column, as a fraction of the stage width (leaders mode) */
  column?: number
  className?: string
}

const GAP = 8
const SHOULDER = 12

interface Placed {
  top: number
  /** y of the name's centre line, stage px */
  y: number
}

/** Sort by anchor y, place each label at its anchor, push down to keep 8px gaps, then pull back up into the stage. */
function placeLabels(anchors: readonly (StageAnchor | null)[], sizes: { heights: number[]; mids: number[]; h: number }): Placed[] {
  const { h } = sizes
  // right after the example file changes, the measurements still belong to the old one, which may have fewer layers
  const heights = anchors.map((_, i) => sizes.heights[i] ?? 44)
  const mids = anchors.map((_, i) => sizes.mids[i] ?? 16)
  const order = anchors
    .map((a, i) => ({ i, y: a ? a.y * h : (i / Math.max(1, anchors.length - 1)) * h }))
    .sort((a, b) => a.y - b.y)
  const tops = new Array<number>(anchors.length).fill(0)
  let floor = 0
  for (const { i, y } of order) {
    const top = Math.max(y - mids[i], floor)
    tops[i] = top
    floor = top + heights[i] + GAP
  }
  // the last label must end inside the stage: walk back up, keeping the gaps
  let ceil = h
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k].i
    if (tops[i] + heights[i] > ceil) tops[i] = Math.max(0, ceil - heights[i])
    ceil = tops[i] - GAP
  }
  return tops.map((top, i) => ({ top, y: top + mids[i] }))
}

export function StackLabels({
  spec,
  mode,
  current,
  selected = null,
  anchors,
  onPreview,
  onSelect,
  noteLayer,
  decorative = false,
  column = 0.62,
  className,
}: StackLabelsProps) {
  const noteIndex = noteLayer ?? spec.active
  if (mode === "list") {
    const noteLayerSpec = spec.layers[noteIndex]
    return (
      <div className={["stk-list", className].filter(Boolean).join(" ")} aria-hidden={decorative || undefined}>
        <ol className="stk-list-ol" aria-label={decorative ? undefined : "Layers of this file, front to back"}>
          {spec.layers.map((layer, i) => {
            const on = current === i || current === "all"
            const inner = (
              <>
                <Marker on={on} phantom={layer.phantom} />
                <span className="stk-list-name type-label">{layer.name}</span>
                {layer.detail ? <span className="stk-list-detail type-figures">{layer.detail}</span> : null}
              </>
            )
            return (
              <li key={layer.id} className="stk-list-row" data-on={on ? "" : undefined}>
                {decorative ? (
                  <span className="stk-list-btn">{inner}</span>
                ) : (
                  <button
                    type="button"
                    className="stk-list-btn"
                    aria-pressed={selected === i}
                    onClick={() => onSelect?.(i)}
                    onFocus={() => onPreview?.(i)}
                    onBlur={() => onPreview?.(null)}
                  >
                    {inner}
                  </button>
                )}
              </li>
            )
          })}
        </ol>
        {noteLayerSpec?.note ? <Note text={noteLayerSpec.note} tool={noteLayerSpec.noteTool} decorative={decorative} /> : null}
      </div>
    )
  }
  return (
    <Leaders
      spec={spec}
      current={current}
      selected={selected}
      anchors={anchors}
      onPreview={onPreview}
      onSelect={onSelect}
      noteIndex={noteIndex}
      decorative={decorative}
      column={column}
      className={className}
    />
  )
}

function Leaders({
  spec,
  current,
  selected,
  anchors = [],
  onPreview,
  onSelect,
  noteIndex,
  decorative,
  column,
  className,
}: Omit<StackLabelsProps, "mode" | "noteLayer"> & { noteIndex: number }) {
  const root = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLDivElement | null)[]>([])
  const names = useRef<(HTMLSpanElement | null)[]>([])
  const [box, setBox] = useState<{ w: number; h: number; heights: number[]; mids: number[] } | null>(null)

  const measure = useCallback(() => {
    const el = root.current
    if (!el) return
    const w = el.clientWidth
    const h = el.clientHeight
    const heights = spec.layers.map((_, i) => items.current[i]?.offsetHeight ?? 44)
    const mids = spec.layers.map((_, i) => {
      const n = names.current[i]
      return n ? n.offsetTop + n.offsetHeight / 2 : 16
    })
    setBox((prev) => {
      if (
        prev &&
        prev.w === w &&
        prev.h === h &&
        prev.heights.every((v, i) => v === heights[i]) &&
        prev.mids.every((v, i) => v === mids[i])
      )
        return prev
      return { w, h, heights, mids }
    })
  }, [spec.layers])

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const ro = new ResizeObserver(() => measure())
    ro.observe(el)
    for (const it of items.current) if (it) ro.observe(it)
    return () => ro.disconnect()
  }, [measure])

  const colX = box ? box.w * column! : 0
  const placed = box ? placeLabels(spec.layers.map((_, i) => anchors[i] ?? null), box) : null

  return (
    <div
      ref={root}
      className={["stk-leaders", className].filter(Boolean).join(" ")}
      style={{ ["--stk-col" as string]: `${column! * 100}%` }}
      aria-hidden={decorative || undefined}
      data-measured={box ? "" : undefined}
    >
      <svg className="stk-leader-lines" aria-hidden="true" focusable="false">
        {spec.layers.map((layer, i) => {
          const a = anchors[i]
          if (!a) return null
          if (!box || !placed) {
            // server HTML: a straight leader to the label's resting point, refined after measuring
            return (
              <g key={layer.id}>
                <line x1={`${a.x * 100}%`} y1={`${a.y * 100}%`} x2={`${column! * 100}%`} y2={`${a.y * 100}%`} />
                <circle cx={`${a.x * 100}%`} cy={`${a.y * 100}%`} r="2" />
              </g>
            )
          }
          const ax = a.x * box.w
          const ay = a.y * box.h
          const ly = placed[i].y
          return (
            <g key={layer.id}>
              <path d={`M${ax.toFixed(1)} ${ay.toFixed(1)}L${(colX - SHOULDER).toFixed(1)} ${ly.toFixed(1)}H${colX.toFixed(1)}`} />
              <circle cx={ax.toFixed(1)} cy={ay.toFixed(1)} r="2" />
            </g>
          )
        })}
      </svg>
      {spec.layers.map((layer, i) => {
        const on = current === i || current === "all"
        const a = anchors[i]
        const top = placed ? `${placed[i].top}px` : `calc(${(a?.y ?? i / spec.layers.length) * 100}% - 16px)`
        const inner = (
          <>
            <span className="stk-label-name type-label" ref={(n) => void (names.current[i] = n)}>
              <Marker on={on} phantom={layer.phantom} />
              {layer.name}
            </span>
            {layer.detail ? <span className="stk-label-detail type-figures">{layer.detail}</span> : null}
          </>
        )
        return (
          <div
            key={layer.id}
            ref={(n) => void (items.current[i] = n)}
            className="stk-label"
            data-on={on ? "" : undefined}
            style={{ top }}
            onPointerEnter={decorative ? undefined : () => onPreview?.(i)}
            onPointerLeave={decorative ? undefined : () => onPreview?.(null)}
          >
            {decorative ? (
              <span className="stk-label-btn">{inner}</span>
            ) : (
              <button
                type="button"
                className="stk-label-btn"
                aria-pressed={selected === i}
                onClick={() => onSelect?.(i)}
                onFocus={() => onPreview?.(i)}
                onBlur={() => onPreview?.(null)}
              >
                {inner}
              </button>
            )}
            {i === noteIndex && layer.note ? <Note text={layer.note} tool={layer.noteTool} decorative={decorative} /> : null}
          </div>
        )
      })}
    </div>
  )
}

function Marker({ on, phantom }: { on: boolean; phantom?: boolean }) {
  return <span className="stk-marker" data-on={on ? "" : undefined} data-phantom={phantom ? "" : undefined} aria-hidden="true" />
}

/** The active layer's note. The tool's name inside it becomes a link to the tool. */
function Note({ text, tool, decorative }: { text: string; tool?: string; decorative?: boolean }) {
  const parts = splitToolName(text, tool)
  return (
    <p className="stk-note type-small">
      {parts.before}
      {parts.name ? (
        decorative ? (
          <span className="stk-note-link">{parts.name}</span>
        ) : (
          <Link href={`/tools/${tool}`} className="stk-note-link">
            {parts.name}
          </Link>
        )
      ) : null}
      {parts.after}
    </p>
  )
}

/** Find the tool's name inside the note ("Compress PDF shrinks it."): that part becomes the link. */
function splitToolName(text: string, tool?: string): { before: string; name: string; after: string } {
  const name = tool ? tools.find((t) => t.slug === tool)?.name : undefined
  const at = name ? text.toLowerCase().indexOf(name.toLowerCase()) : -1
  if (!name || at < 0) return { before: text, name: "", after: "" }
  return { before: text.slice(0, at), name: text.slice(at, at + name.length), after: text.slice(at + name.length) }
}
