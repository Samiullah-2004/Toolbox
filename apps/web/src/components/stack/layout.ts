/**
 * Geometry for the CSS stacks, computed from pose.ts on the server (no DOM, no React). Every number
 * the stylesheet needs is written into CSS variables, so the drawings are complete in the server HTML
 * and only the scale (`--stk-u`, from container units) is resolved by the browser.
 */
import {
  COMPOSITION,
  POSE,
  SHAPE_SIZE,
  fitPoints,
  layerAnchor,
  layerCorners,
  layerZ,
  projectPoint,
  pullLift,
  slabThickness,
  stackFloorY,
  stackZBase,
  stagePoint,
  type LayerState,
  type PoseLayer,
  type Region,
  type SlabShape,
  type StackFit,
} from "./pose"
import type { StackLayer, StackSpec } from "./specs"
import { categories, type CategoryId } from "@/lib/tools"

export type StackSize = "hero" | "header" | "panel"

const CATEGORY_IDS = new Set<string>(categories.map((c) => c.id))

/** The category a spec belongs to (its id), or null for the page stacks. */
export function specCategory(spec: StackSpec): CategoryId | null {
  return CATEGORY_IDS.has(spec.id) ? (spec.id as CategoryId) : null
}

export function poseLayers(layers: readonly StackLayer[]): PoseLayer[] {
  return layers.map((l) => ({ shape: l.shape, t: l.phantom ? 0 : slabThickness(l.share) }))
}

function r4(n: number) {
  return Math.round(n * 10000) / 10000
}

/** Stage aspect per size: [designed for the list / no labels, designed with the leader column]. */
export const SIZE_ASPECT: Record<StackSize, { all: number; leaders: number }> = {
  hero: { all: COMPOSITION.narrow.aspect, leaders: COMPOSITION.wide.aspect },
  header: { all: 4 / 3, leaders: 4 / 3 },
  panel: { all: 1, leaders: 4 / 3 },
}

const REGION_ALL: Region = COMPOSITION.narrow.stackRegion
const REGION_LEADERS: Region = COMPOSITION.wide.stackRegion

/** All corners of a stack at one explode, with the given layers pulled. */
function stackPoints(layers: readonly PoseLayer[], explode: number, pulled: (i: number) => boolean, gap: number = POSE.gap) {
  const floor = stackFloorY(layers)
  const zb = zBaseFor(layers, explode, gap)
  const pts: [number, number, number][] = []
  layers.forEach((l, i) => {
    pts.push(...layerCorners(l, zFor(layers, i, explode, zb, gap), floor, { dy: pulled(i) ? -pullLift(layers, i) : 0 }))
  })
  return pts
}

/** layerZ / stackZBase with a custom gap (the small drawings use a tighter one). */
function zFor(layers: readonly PoseLayer[], i: number, explode: number, zBase: number, gap: number) {
  return gap === POSE.gap ? layerZ(layers, i, explode, zBase) : layerZ(layers, i, (explode * gap) / POSE.gap, zBase)
}
function zBaseFor(layers: readonly PoseLayer[], explode: number, gap: number) {
  return gap === POSE.gap ? stackZBase(layers, explode) : stackZBase(layers, (explode * gap) / POSE.gap)
}

export interface FitVars {
  fw: number
  fh: number
  cx: number
  cy: number
  ox: number
  oy: number
}

function fitVars(fit: StackFit): FitVars {
  return { fw: r4(fit.perCqw), fh: r4(fit.perCqh), cx: r4(fit.cx), cy: r4(fit.cy), ox: r4(fit.ox), oy: r4(fit.oy) }
}

/** CSS variables for one fit, with a prefix ("a" = all widths, "l" = with the leader column). */
export function fitStyle(prefix: string, f: FitVars): Record<string, string> {
  return {
    [`--${prefix}-fw`]: String(f.fw),
    [`--${prefix}-fh`]: String(f.fh),
    [`--${prefix}-cx`]: `${r4(f.cx * 100)}%`,
    [`--${prefix}-cy`]: `${r4(f.cy * 100)}%`,
    [`--${prefix}-ox`]: String(f.ox),
    [`--${prefix}-oy`]: String(f.oy),
  }
}

export interface SlabGeom {
  i: number
  layer: StackLayer
  shape: SlabShape
  w: number
  h: number
  /** thickness in units (0 for a phantom) */
  t: number
  /** sum of the thicknesses in front of this sheet */
  behind: number
  /** how far it rises when pulled (units) */
  lift: number
}

export interface StackGeom {
  slabs: SlabGeom[]
  sumT: number
  floorY: number
  /** fits: for the list / no-label layout, and for the leader column layout */
  all: StackFit
  leaders: StackFit
  /** the contact shadow at rest, in units relative to the pivot's image */
  shadow: ShadowGeom
}

export interface ShadowGeom {
  /** centre */
  x: number
  y: number
  /** the long axis (along the stack's depth) and the short axis, in units */
  len: number
  wid: number
  /** rotation of the long axis and the skew that keeps the short axis on the width direction, degrees */
  rot: number
  skew: number
}

/**
 * The floor shadow as a parallelogram under the footprint: one axis along the stack's width, one along
 * its depth, both projected, so a radial gradient inside it lands as a soft ellipse on the floor.
 */
function shadowFor(layers: readonly PoseLayer[], explode: number, distance: number, gap: number = POSE.gap): ShadowGeom {
  const floor = stackFloorY(layers)
  const zb = zBaseFor(layers, explode, gap)
  let wMax = 0
  for (const l of layers) wMax = Math.max(wMax, SHAPE_SIZE[l.shape].w)
  const last = layers.length - 1
  const zFront = zFor(layers, 0, explode, zb, gap) + 0.5
  const zBack = zFor(layers, last, explode, zb, gap) - layers[last].t - 0.5
  const half = wMax * 0.62
  const p = (x: number, z: number) => projectPoint(x, floor, z, distance)
  const c = p(0, (zFront + zBack) / 2)
  const front = p(0, zFront)
  const back = p(0, zBack)
  const left = p(-half, (zFront + zBack) / 2)
  const right = p(half, (zFront + zBack) / 2)
  // long axis: front → back; short axis: left → right
  const ax = back[0] - front[0]
  const ay = back[1] - front[1]
  const bx = right[0] - left[0]
  const by = right[1] - left[1]
  const rot = Math.atan2(by, bx)
  // express the depth axis in the rotated frame: u along width, v perpendicular
  const cos = Math.cos(-rot)
  const sin = Math.sin(-rot)
  const du = ax * cos - ay * sin
  const dv = ax * sin + ay * cos
  const wid = Math.hypot(bx, by)
  // skewX(φ) sends (0, v) to (v·tanφ, v): the depth axis is (du, dv), so tanφ = du / dv
  const skew = Math.abs(dv) < 1e-6 ? 0 : Math.atan(du / dv)
  return {
    x: r4(c[0]),
    y: r4(c[1]),
    len: r4(Math.abs(dv)),
    wid: r4(wid),
    rot: r4((rot * 180) / Math.PI),
    skew: r4((skew * 180) / Math.PI),
  }
}

/**
 * The layout of a LayerStack: slab sizes and the fits for both label layouts. The fit covers the rest
 * explode with every layer pulled, so hovering a label never pushes the drawing out of its stage, and
 * (for the header) the "whole file" explode of 1.15.
 */
export function stackGeom(spec: StackSpec, size: StackSize, explode: number): StackGeom {
  const layers = poseLayers(spec.layers)
  const slabs: SlabGeom[] = []
  let behind = 0
  spec.layers.forEach((layer, i) => {
    const { w, h } = SHAPE_SIZE[layer.shape]
    slabs.push({ i, layer, shape: layer.shape, w, h, t: r4(layers[i].t), behind: r4(behind), lift: r4(pullLift(layers, i)) })
    behind += layers[i].t
  })
  // hover pulls stay inside the fit; the tall "rise clear" pulls (pullLift) only for the drawing's own active sheet
  const plain = (i: number) => i === spec.active || Math.abs(pullLift(layers, i) - POSE.pull * SHAPE_SIZE[layers[i].shape].h) < 1e-6
  const pts = [
    ...stackPoints(layers, explode, plain),
    ...stackPoints(layers, explode, () => false),
    ...(size === "header" ? stackPoints(layers, Math.max(explode, 1.15), () => false) : []),
  ]
  const aspect = SIZE_ASPECT[size]
  const all = fitPoints(pts, aspect.all, REGION_ALL)
  const leaders = fitPoints(pts, aspect.leaders, REGION_LEADERS)
  return {
    slabs,
    sumT: r4(behind),
    floorY: r4(stackFloorY(layers)),
    all,
    leaders,
    shadow: shadowFor(layers, explode, all.distance),
  }
}

export { fitVars }

/** Where each layer's leader dot lands, as stage fractions, at rest (for the server HTML). */
export function restAnchors(spec: StackSpec, fit: StackFit, explode: number, pulled: number | null) {
  const layers = poseLayers(spec.layers)
  const floor = stackFloorY(layers)
  const zb = stackZBase(layers, explode)
  return layers.map((l, i) => {
    const [x, y, z] = layerAnchor(l, layerZ(layers, i, explode, zb), floor, 0)
    return stagePoint(fit, [x, y - (pulled === i ? pullLift(layers, i) : 0), z])
  })
}

/* ---------- The small drawings (MiniStack) ---------- */

export interface MiniGeom {
  slabs: SlabGeom[]
  sumT: number
  floorY: number
  /** px per unit */
  u: number
  /** gap in units, so that explode 1 opens by size / 12 px per sheet */
  gap: number
  ox: number
  oy: number
  shadow: ShadowGeom
}

export function miniGeom(spec: StackSpec, size: number): MiniGeom {
  const picked = spec.layers.slice(0, 3)
  const layers = poseLayers(picked).map((l) => ({ ...l, t: Math.max(l.t, 0.03) }))
  // fixed-point: the gap in units depends on the scale, which depends on the gap
  let u = size / 6
  let fit: StackFit | null = null
  let gap = POSE.gap
  for (let pass = 0; pass < 6; pass++) {
    gap = size / 12 / u
    const pts = [...stackPoints(layers, 0.25, () => false, gap), ...stackPoints(layers, 1, () => false, gap)]
    fit = fitPoints(pts, 1, [0.04, 0.04, 0.96, 0.96], 1.04)
    u = (fit.perCqh * size) / 100
    u = Math.min(u, (fit.perCqw * size) / 100)
  }
  const f = fit as StackFit
  const slabs: SlabGeom[] = []
  let behind = 0
  picked.forEach((layer, i) => {
    const { w, h } = SHAPE_SIZE[layer.shape]
    slabs.push({ i, layer, shape: layer.shape, w, h, t: r4(layers[i].t), behind: r4(behind), lift: r4(pullLift(layers, i)) })
    behind += layers[i].t
  })
  return {
    slabs,
    sumT: r4(behind),
    floorY: r4(stackFloorY(layers)),
    u: r4(u),
    gap: r4(gap),
    ox: r4(f.ox),
    oy: r4(f.oy),
    shadow: shadowFor(layers, 0.25, (POSE.cssPerspectiveFactor * size) / u, gap),
  }
}

/* ---------- Free placement (MoveStack, Slab) ---------- */

export interface FreeSlab {
  key: string
  shape: SlabShape
  w: number
  h: number
  t: number
  x: number
  y: number
  z: number
  turn: number
}

/** A sheet placed by its own state: x/z of its front-face centre, y of its top edge, turn in degrees. */
export function freeSlab(key: string, shape: SlabShape, t: number, floorY: number, z: number, s: LayerState = {}): FreeSlab {
  const { w, h } = SHAPE_SIZE[shape]
  const lift = (s.pull ?? 0) * POSE.pull * h
  return {
    key,
    shape,
    w,
    h,
    t: r4(s.t ?? t),
    x: r4(s.dx ?? 0),
    y: r4(floorY - h - lift + (s.dy ?? 0)),
    z: r4(z + (s.dz ?? 0)),
    turn: r4(s.turnDeg ?? 0),
  }
}

/** Corners of a free sheet in stack coordinates (for fitting). */
export function freeCorners(f: FreeSlab): [number, number, number][] {
  const out: [number, number, number][] = []
  const turn = (f.turn * Math.PI) / 180
  const c = Math.cos(turn)
  const s = Math.sin(turn)
  for (const dz of [0, -f.t]) {
    for (const [px, py] of [
      [-f.w / 2, f.y],
      [f.w / 2, f.y],
      [f.w / 2, f.y + f.h],
      [-f.w / 2, f.y + f.h],
    ] as const) {
      out.push([f.x + c * px + s * dz, py, f.z - s * px + c * dz])
    }
  }
  return out
}

export { fitPoints, projectPoint, r4 }
