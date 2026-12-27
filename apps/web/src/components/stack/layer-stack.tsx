"use client"

import { ViewTransition, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { fitStyle, fitVars, restAnchors, specCategory, stackGeom, type StackSize } from "./layout"
import { SlabBody, vars } from "./slab-parts"
import type { StackSpec } from "./specs"
import { StackLabels, type StageAnchor } from "./stack-labels"
import { useArrival } from "./use-arrival"

export interface LayerStackProps {
  spec: StackSpec
  size: StackSize
  /** "leaders": leader column at ≥1024px and an ordered list on smaller screens; "leaders-wide": the column
   *  at ≥1024px and nothing on smaller screens; "list": always the list; "none" */
  labels: "leaders" | "leaders-wide" | "list" | "none"
  /** the resting explode (1 = the drawing's standard spacing) */
  explode?: number
  /** the layer drawn as active (pulled up, in the category colour); "all" opens the whole file; null/undefined = the spec's own */
  active?: number | "all" | null
  /** true: opens from 0.6 on mount; "view": opens from 0.35 when 35% visible (once). Calm: at rest from the start */
  arrival?: boolean | "view"
  /** wraps the drawing in a shared-element <ViewTransition> with this name */
  viewTransitionName?: string
  className?: string
}

/**
 * An exploded-view drawing of one file: paper sheets standing one behind the other, receding up and
 * to the right, with ISO leader labels. CSS 3D only (no three.js); complete in the server HTML.
 */
export function LayerStack({
  spec,
  size,
  labels: labelsProp,
  explode = 1,
  active,
  arrival,
  viewTransitionName,
  className,
}: LayerStackProps) {
  const labels = labelsProp === "leaders-wide" ? "leaders" : labelsProp
  const geom = useMemo(() => stackGeom(spec, size, explode), [spec, size, explode])
  const category = specCategory(spec)
  const decorative = size === "header"
  const n = spec.layers.length

  const [preview, setPreview] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const current: number | "all" | null = preview ?? selected ?? (active === undefined || active === null ? spec.active : active)

  const viewRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const openMs = arrival === "view" ? 560 + 60 * (n - 1) : 300 + 50 * (n - 1)
  const phase = useArrival(viewRef, arrival, openMs + 40)

  // Leader anchors: worked out from the pose for the server HTML, then measured from the 1px anchor
  // spans on the faces (resize, state changes, and every frame while sheets are moving).
  const initialAnchors = useMemo(
    () => (labels === "leaders" ? restAnchors(spec, geom.leaders, explode, spec.active) : []),
    [labels, spec, geom, explode],
  )
  const [measured, setMeasured] = useState<StageAnchor[] | null>(null)

  const measure = useCallback(() => {
    const stage = stageRef.current
    if (!stage || labels !== "leaders") return
    const box = stage.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) return
    // on smaller screens CSS hides the column, so there is nothing to follow
    if (!stage.querySelector<HTMLElement>(".stk-labels-wide")?.offsetParent) return
    const spans = stage.querySelectorAll<HTMLElement>("[data-stk-anchor]")
    const next: StageAnchor[] = []
    spans.forEach((s) => {
      const r = s.getBoundingClientRect()
      next.push({ x: (r.left + r.width / 2 - box.left) / box.width, y: (r.top + r.height / 2 - box.top) / box.height })
    })
    setMeasured((prev) =>
      prev && prev.length === next.length && prev.every((p, i) => Math.abs(p.x - next[i].x) < 1e-4 && Math.abs(p.y - next[i].y) < 1e-4)
        ? prev
        : next,
    )
  }, [labels])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage || labels !== "leaders") return
    const ro = new ResizeObserver(() => measure())
    ro.observe(stage)
    return () => ro.disconnect()
  }, [labels, measure])

  // follow the sheets while they move (pull, explode, arrival): ~900ms of frames after each change
  useEffect(() => {
    if (labels !== "leaders") return
    let raf = 0
    const until = performance.now() + 900 + 60 * n
    const tick = () => {
      measure()
      if (performance.now() < until) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [labels, measure, current, phase, n])

  const anchors = measured ?? initialAnchors

  const style = vars({
    ...fitStyle("a", fitVars(geom.all)),
    ...fitStyle("l", fitVars(geom.leaders)),
    "--stk-n": n,
    "--stk-sumt": geom.sumT,
    "--stk-floor": geom.floorY,
    "--stk-explode-rest": explode,
    "--sh-x": geom.shadow.x,
    "--sh-y": geom.shadow.y,
    "--sh-len": geom.shadow.len,
    "--sh-wid": geom.shadow.wid,
    "--sh-rot": `${geom.shadow.rot}deg`,
    "--sh-skew": `${geom.shadow.skew}deg`,
  })

  const restPhantomActive = spec.layers[spec.active]?.phantom

  const drawing = (
    <div
      className={["stk-root", className].filter(Boolean).join(" ")}
      data-size={size}
      data-labels={labels}
      data-cat={category ?? undefined}
      style={style}
    >
      <div className="stk-stage" ref={stageRef}>
        <div
          className="stk-view"
          ref={viewRef}
          aria-hidden="true"
          data-arrival={arrival ? (arrival === "view" ? `view-${phase}` : `mount-${phase}`) : undefined}
          data-all={current === "all" ? "" : undefined}
        >
          <div className="stk-shadow" />
          <div className="stk">
            {geom.slabs.map((s) => (
              <div
                key={s.layer.id}
                className="stk-slab"
                data-phantom={s.layer.phantom ? "" : undefined}
                data-current={current === s.i ? "" : undefined}
                data-rest={spec.active === s.i ? "" : undefined}
                style={vars({ "--i": s.i, "--w": s.w, "--h": s.h, "--t": s.t, "--behind": s.behind, "--lift": s.lift })}
              >
                <SlabBody
                  face={s.layer.face}
                  shape={s.shape}
                  phantom={s.layer.phantom}
                  ghost={restPhantomActive && spec.active === s.i}
                  spine
                  anchor={labels === "leaders"}
                  seed={s.i}
                  fine={size !== "panel"}
                />
              </div>
            ))}
          </div>
        </div>
        {labels === "leaders" ? (
          <StackLabels
            spec={spec}
            mode="leaders"
            current={current}
            selected={selected}
            anchors={anchors}
            onPreview={setPreview}
            onSelect={(i) => setSelected((v) => (v === i ? null : i))}
            decorative={decorative}
            className="stk-labels-wide"
          />
        ) : null}
      </div>
      {labels !== "none" && labelsProp !== "leaders-wide" ? (
        <StackLabels
          spec={spec}
          mode="list"
          current={current}
          selected={selected}
          onPreview={setPreview}
          onSelect={(i) => setSelected((v) => (v === i ? null : i))}
          decorative={decorative}
          className={labels === "leaders" ? "stk-labels-narrow" : undefined}
        />
      ) : null}
    </div>
  )

  if (!viewTransitionName) return drawing
  return (
    <ViewTransition name={viewTransitionName} share="morph" default="none">
      {drawing}
    </ViewTransition>
  )
}
