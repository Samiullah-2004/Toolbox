/**
 * The pose contract: one camera, one light, one way of standing paper layers in space. Both renderers
 * read it: the CSS stacks (components/stack/*) and the WebGL hero (components/three/*). Keep it free of
 * React, DOM and three.js, so server components, the engine and the unit tests can all import it.
 *
 * Coordinates are scene units in the CSS convention: x to the right, y DOWN, z toward the viewer.
 * (three.js has y up: flip the sign of y when you build a scene from these numbers.)
 *
 * How a stack stands:
 * - layer 0 is the front sheet; the others stand behind it, front to back;
 * - every sheet stands on one floor (they are bottom-aligned) and is centred in x;
 * - a sheet's front face is at z = layerZ(i); its thickness goes back from there (toward −z);
 * - a pulled sheet slides up by POSE.pull × its own height;
 * - the camera looks at the stack from 12° above and 34° to the left, so the stack recedes up and to the
 *   right and you see the front faces, the top edges and the right-hand edge (the thickness, where the
 *   active layer's spine is).
 */

export type SlabShape = "page" | "frame" | "photo" | "strip" | "square"

export const POSE = {
  rotYDeg: -34,
  elevDeg: 12,
  fovDeg: 20,
  /** units between neighbouring sheets at explode 1 */
  gap: 1.2,
  /** a pulled sheet slides up by this share of its own height */
  pull: 0.28,
  explodeMax: 1.35,
  rubber: 0.35,
  /** = 1 / (2·tan(fov/2)): CSS perspective = stage height × 2.84 matches the WebGL camera */
  cssPerspectiveFactor: 2.84,
} as const

/** Stage aspect and where the stack sits in it, as [left, top, right, bottom] fractions of the stage. */
export const COMPOSITION = {
  wide: { aspect: 3 / 2, stackRegion: [0, 0, 0.62, 1] },
  narrow: { aspect: 10 / 9, stackRegion: [0.06, 0.06, 0.94, 0.94] },
} as const

export type Region = readonly [number, number, number, number]

/** Width × height of each sheet shape, in scene units. */
export const SHAPE_SIZE: Record<SlabShape, { w: number; h: number }> = {
  page: { w: 3, h: 4.243 },
  frame: { w: 3.6, h: 2.025 },
  photo: { w: 3.6, h: 2.7 },
  strip: { w: 3.6, h: 1.2 },
  square: { w: 3, h: 3 },
}

/** Thickness is size (rule 1): t = 0.015 + 0.25 × the layer's share of the file's bytes. */
export function slabThickness(share: number): number {
  return 0.015 + 0.25 * Math.max(0, share)
}

/**
 * How far sheet i rises when it is pulled, in units: POSE.pull × its own height. A sheet standing
 * behind a taller one (a sound strip behind a video frame) would stay hidden, so it rises until only
 * its lowest fifth is still behind the tallest sheet in front of it.
 */
export function pullLift(layers: readonly PoseLayer[], i: number): number {
  const h = SHAPE_SIZE[layers[i].shape].h
  let front = 0
  for (let j = 0; j < i; j++) front = Math.max(front, SHAPE_SIZE[layers[j].shape].h)
  return front > h + 1e-6 ? front - h + 0.8 * h : POSE.pull * h
}

/** The leader dot on each front face: this far in from the face's right edge and down from its top. */
export const ANCHOR = { fromRight: 0.12, fromTop: 0.3 } as const

/** The bounding box of the stack is fitted to its region with this much room around it. */
export const FIT_MARGIN = 1.04

const DEG = Math.PI / 180
const RY = POSE.rotYDeg * DEG
const RX = -POSE.elevDeg * DEG
const COS_Y = Math.cos(RY)
const SIN_Y = Math.sin(RY)
const COS_X = Math.cos(RX)
const SIN_X = Math.sin(RX)

/**
 * The stack's rotation, exactly as CSS applies `rotateX(-12deg) rotateY(-34deg)`: rotateY first, then
 * rotateX. Returns the rotated point (still y down, z toward the viewer).
 */
export function rotatePoint(x: number, y: number, z: number): [number, number, number] {
  const x1 = COS_Y * x + SIN_Y * z
  const z1 = -SIN_Y * x + COS_Y * z
  return [x1, COS_X * y - SIN_X * z1, SIN_X * y + COS_X * z1]
}

/**
 * Rotate, then project with a camera `distance` units in front of the pivot (CSS `perspective`).
 * Returns screen units relative to the pivot's image (x right, y down).
 */
export function projectPoint(x: number, y: number, z: number, distance: number): [number, number] {
  const [rx, ry, rz] = rotatePoint(x, y, z)
  const f = distance / (distance - rz)
  return [rx * f, ry * f]
}

/** One sheet as the geometry sees it. */
export interface PoseLayer {
  shape: SlabShape
  /** thickness in units (0 for a phantom, which is a flat outline) */
  t: number
}

/**
 * z of layer i's front face for a given explode. Closed (explode 0) the sheets touch, so the closed
 * stack is exactly as deep as its thicknesses add up to; each step of explode adds POSE.gap per sheet.
 * `zBase` puts the pivot inside the stack (see stackZBase).
 */
export function layerZ(layers: readonly PoseLayer[], i: number, explode: number, zBase: number): number {
  let behind = 0
  for (let j = 0; j < i; j++) behind += layers[j].t
  return zBase - behind - i * POSE.gap * explode
}

/** The pivot sits halfway through the stack's depth at `explode` (the camera aims at the middle). */
export function stackZBase(layers: readonly PoseLayer[], explode: number): number {
  if (layers.length === 0) return 0
  const last = layers.length - 1
  const depth = -layerZ(layers, last, explode, 0) + layers[last].t
  return depth / 2
}

/** The floor's y relative to the pivot: the pivot is at mid-height of the tallest sheet. */
export function stackFloorY(layers: readonly PoseLayer[]): number {
  let h = 0
  for (const l of layers) h = Math.max(h, SHAPE_SIZE[l.shape].h)
  return h / 2
}

/** A sheet's placement for one state of the drawing. */
export interface LayerState {
  /** 0–1: how far it is pulled up */
  pull?: number
  /** extra offset in units, in the stack's own axes (used by the five-moves drawings) */
  dx?: number
  dy?: number
  dz?: number
  /** turn about the sheet's own vertical centre line, in degrees (used by the five-moves drawings) */
  turnDeg?: number
  /** thickness override in units */
  t?: number
}

/** The 8 corners of a sheet (front rectangle, then back rectangle) in stack coordinates. */
export function layerCorners(
  layer: PoseLayer,
  z: number,
  floorY: number,
  state: LayerState = {},
): [number, number, number][] {
  const { w, h } = SHAPE_SIZE[layer.shape]
  const t = state.t ?? layer.t
  const lift = (state.pull ?? 0) * POSE.pull * h
  const top = floorY - h - lift + (state.dy ?? 0)
  const bottom = top + h
  const cx = state.dx ?? 0
  const cz = z + (state.dz ?? 0)
  const turn = (state.turnDeg ?? 0) * DEG
  const c = Math.cos(turn)
  const s = Math.sin(turn)
  const out: [number, number, number][] = []
  for (const dz of [0, -t]) {
    for (const [px, py] of [
      [-w / 2, top],
      [w / 2, top],
      [w / 2, bottom],
      [-w / 2, bottom],
    ] as const) {
      // turn about the sheet's vertical centre line (CSS rotateY on the sheet, origin at its centre)
      out.push([cx + c * px + s * dz, py, cz - s * px + c * dz])
    }
  }
  return out
}

/** The leader-dot point of a sheet, in stack coordinates. */
export function layerAnchor(layer: PoseLayer, z: number, floorY: number, pull = 0): [number, number, number] {
  const { w, h } = SHAPE_SIZE[layer.shape]
  const top = floorY - h - pull * POSE.pull * h
  return [w / 2 - ANCHOR.fromRight, top + ANCHOR.fromTop, z]
}

/** The result of fitting a drawing into its stage region. */
export interface StackFit {
  /**
   * Scale, as "units fit when the region's WIDTH binds" and "…HEIGHT binds": the CSS scale is
   * min(perCqw × 1cqw, perCqh × 1cqh) px per unit, so the fit also holds if the stage's aspect changes.
   */
  perCqw: number
  perCqh: number
  /** pixels per unit ÷ stage height, at the designed aspect */
  k: number
  /** camera distance in units at the designed aspect (= 2.84 / k) */
  distance: number
  /** centre of the projected bounding box relative to the pivot's image, in units */
  ox: number
  oy: number
  /** the region's centre, as stage fractions */
  cx: number
  cy: number
  /** the stage aspect (width / height) the fit was made for */
  aspect: number
}

/**
 * Fit the projected bounding box of `points` (stack coordinates, several states of the drawing at once
 * if it moves) into `region` of a stage with `aspect` = width / height, with FIT_MARGIN room. The camera
 * distance depends on the scale (perspective = stage height × 2.84), so this iterates to a fixed point.
 */
export function fitPoints(points: readonly (readonly [number, number, number])[], aspect: number, region: Region, margin = FIT_MARGIN): StackFit {
  const [l, t, r, b] = region
  const rw = r - l
  const rh = b - t
  let k = 0.1
  let minX = 0
  let maxX = 0
  let minY = 0
  let maxY = 0
  for (let pass = 0; pass < 12; pass++) {
    const distance = POSE.cssPerspectiveFactor / k
    minX = Infinity
    maxX = -Infinity
    minY = Infinity
    maxY = -Infinity
    for (const [x, y, z] of points) {
      const [sx, sy] = projectPoint(x, y, z, distance)
      if (sx < minX) minX = sx
      if (sx > maxX) maxX = sx
      if (sy < minY) minY = sy
      if (sy > maxY) maxY = sy
    }
    const bw = Math.max(maxX - minX, 1e-3) * margin
    const bh = Math.max(maxY - minY, 1e-3) * margin
    k = Math.min((rw * aspect) / bw, rh / bh)
  }
  const bw = Math.max(maxX - minX, 1e-3) * margin
  const bh = Math.max(maxY - minY, 1e-3) * margin
  return {
    perCqw: (100 * rw) / bw,
    perCqh: (100 * rh) / bh,
    k,
    distance: POSE.cssPerspectiveFactor / k,
    ox: (minX + maxX) / 2,
    oy: (minY + maxY) / 2,
    cx: l + rw / 2,
    cy: t + rh / 2,
    aspect,
  }
}

/** Pixels per unit for a fit on a stage of the given pixel size (what the CSS min() resolves to). */
export function fitScale(fit: StackFit, stageW: number, stageH: number): number {
  return Math.min((fit.perCqw * stageW) / 100, (fit.perCqh * stageH) / 100)
}

/**
 * Where a stack point lands on the stage, as fractions of the stage box. Pass the measured stage size
 * (or none, for the designed aspect) so the projection uses the same camera distance as the CSS.
 */
export function stagePoint(
  fit: StackFit,
  p: readonly [number, number, number],
  stage?: { w: number; h: number },
): { x: number; y: number } {
  const w = stage && stage.w > 0 && stage.h > 0 ? stage.w : fit.aspect
  const h = stage && stage.w > 0 && stage.h > 0 ? stage.h : 1
  const s = fitScale(fit, w, h)
  const distance = (POSE.cssPerspectiveFactor * h) / s
  const [sx, sy] = projectPoint(p[0], p[1], p[2], distance)
  return { x: fit.cx + ((sx - fit.ox) * s) / w, y: fit.cy + ((sy - fit.oy) * s) / h }
}
