// Where a drawing sits on the stage: the pose contract's fit (stack/pose.ts) applied to one stack of
// sheets, exactly as the CSS stack applies it, so the WebGL frame and the CSS drawing overlay each
// other. No three.js here, so the harness and tests can use it without the engine.

import { COMPOSITION, POSE, fitPoints, SHAPE_SIZE, type SlabShape, type StackFit } from "@/components/stack/pose"
import { stackGeom } from "@/components/stack/layout"
import type { StackSpec } from "@/components/stack/specs"

export type CompositionId = keyof typeof COMPOSITION

export interface FitLayer {
  shape: SlabShape
  t: number
  /** a sheet of its own size (the person's photo); defaults to the shape's size */
  w?: number
  h?: number
}

/**
 * The fit of an example stack: exactly the CSS LayerStack's hero fit (stack/layout.ts), so the WebGL
 * frame overlays the CSS drawing. Wide = the leader-column layout, narrow = the list layout.
 */
export function fitSpec(spec: StackSpec, composition: CompositionId): StackFit {
  const geom = stackGeom(spec, "hero", 1)
  return composition === "wide" ? geom.leaders : geom.all
}

/**
 * The fit of the person's own file (sheets of their own size, nothing pulled), built the same way:
 * every corner at explode 1, fitted into the composition's stack region.
 */
export function fitStack(layers: readonly FitLayer[], composition: CompositionId): StackFit {
  const { aspect, stackRegion } = COMPOSITION[composition]
  const points: [number, number, number][] = []
  const sizes = layers.map((l) => ({ w: l.w ?? SHAPE_SIZE[l.shape].w, h: l.h ?? SHAPE_SIZE[l.shape].h }))
  const floorY = Math.max(...sizes.map((s) => s.h)) / 2
  const last = layers.length - 1
  const behindAll = layers.slice(0, last).reduce((a, l) => a + l.t, 0)
  const zBase = (behindAll + last * POSE.gap + (layers[last]?.t ?? 0)) / 2
  let behind = 0
  layers.forEach((l, i) => {
    const { w, h } = sizes[i]
    const z = zBase - behind - i * POSE.gap
    behind += l.t
    for (const dz of [0, -l.t]) for (const [x, y] of [[-w / 2, floorY - h], [w / 2, floorY - h], [w / 2, floorY], [-w / 2, floorY]] as const) points.push([x, y, z + dz])
  })
  return fitPoints(points, aspect, stackRegion)
}
