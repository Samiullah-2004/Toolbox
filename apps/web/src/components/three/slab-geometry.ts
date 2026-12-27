// One sheet of the exploded view as geometry: a thin box W × H × t with 12 segments across its width
// so it can bend a little while it moves (the "paper flex", full tier only). The six box sides are
// regrouped into two draw groups, [edges + back] and [front face], so a five-sheet PDF costs ten
// slab draw calls instead of thirty. Vertex colours carry the small tone steps that keep the edges
// readable when the governor swaps in unlit materials.

import { BoxGeometry, BufferAttribute, type BufferGeometry } from "three"

export const SLAB_SEGMENTS = 12

/** Tone of each side relative to #E7E4DB in unlit ("basic") mode: top, visible edge, bottom */
const BASIC_TONE = { top: 1, side: 0.86, bottom: 0.72, back: 0.8 }
/** In lit mode the back is #D9D6CC, a touch darker than the edges (#E7E4DB) */
const LIT_BACK = 0xd9 / 0xe7

export interface SlabGeometry {
  geometry: BufferGeometry
  /** The unbent vertex positions, for the flex deformation */
  base: Float32Array
  /** Which box side each vertex belongs to: 0 +x, 1 −x, 2 +y, 3 −y, 4 +z (face), 5 −z (back) */
  side: Uint8Array
  width: number
  height: number
  depth: number
  /** The flex the vertices currently show, so an unchanged value costs nothing */
  flex: number
}

export function createSlabGeometry(width: number, height: number, depth: number): SlabGeometry {
  const box = new BoxGeometry(width, height, depth, SLAB_SEGMENTS, 1, 1)
  const index = box.getIndex()!
  const groups = box.groups.slice()
  const position = box.getAttribute("position") as BufferAttribute
  const count = position.count

  // Every box side owns its vertices; mark which side each vertex is on
  const side = new Uint8Array(count)
  for (let g = 0; g < groups.length; g++) {
    const { start, count: n } = groups[g]
    for (let k = start; k < start + n; k++) side[index.getX(k)] = groups[g].materialIndex ?? g
  }

  // Regroup the index: edges and back first (material 0), then the face (material 1)
  const src = index.array
  const reordered = new (src.constructor as Uint16ArrayConstructor)(src.length)
  let at = 0
  for (const g of groups) {
    if (g.materialIndex === 4) continue
    reordered.set(src.subarray(g.start, g.start + g.count), at)
    at += g.count
  }
  const edgeCount = at
  const face = groups.find((g) => g.materialIndex === 4)!
  reordered.set(src.subarray(face.start, face.start + face.count), at)
  box.setIndex(new BufferAttribute(reordered, 1))
  box.clearGroups()
  box.addGroup(0, edgeCount, 0)
  box.addGroup(edgeCount, face.count, 1)

  const colors = new Float32Array(count * 3)
  box.setAttribute("color", new BufferAttribute(colors, 3))
  const slab: SlabGeometry = { geometry: box, base: Float32Array.from(position.array as Float32Array), side, width, height, depth, flex: 0 }
  setSlabTones(slab, false)
  return slab
}

/** Lit mode: the back a touch darker. Basic mode: the baked top/side/bottom tones (§6.5). */
export function setSlabTones(slab: SlabGeometry, basic: boolean) {
  const colors = slab.geometry.getAttribute("color") as BufferAttribute
  const arr = colors.array as Float32Array
  for (let v = 0; v < slab.side.length; v++) {
    const s = slab.side[v]
    let tone = 1
    if (basic) tone = s === 2 ? BASIC_TONE.top : s === 3 ? BASIC_TONE.bottom : s === 5 ? BASIC_TONE.back : BASIC_TONE.side
    else if (s === 5) tone = LIT_BACK
    arr[v * 3] = arr[v * 3 + 1] = arr[v * 3 + 2] = tone
  }
  colors.needsUpdate = true
}

/**
 * Bends the sheet around a vertical axis: x' = R·sin(x/R), z' = z + R(1 − cos(x/R)), R = W/(2·flex).
 * The edges come forward like a page held by its middle. Normals are written analytically, so
 * nothing is allocated per frame.
 */
export function applyFlex(slab: SlabGeometry, flex: number) {
  if (Math.abs(flex - slab.flex) < 1e-4) return
  slab.flex = flex
  const position = slab.geometry.getAttribute("position") as BufferAttribute
  const normal = slab.geometry.getAttribute("normal") as BufferAttribute
  const p = position.array as Float32Array
  const n = normal.array as Float32Array
  const base = slab.base
  const flat = Math.abs(flex) < 1e-4
  const R = flat ? 0 : slab.width / (2 * flex)
  for (let v = 0, i = 0; v < slab.side.length; v++, i += 3) {
    const x = base[i]
    const y = base[i + 1]
    const z = base[i + 2]
    const s = slab.side[v]
    if (flat) {
      p[i] = x
      p[i + 2] = z
      n[i] = s === 0 ? 1 : s === 1 ? -1 : 0
      n[i + 1] = s === 2 ? 1 : s === 3 ? -1 : 0
      n[i + 2] = s === 4 ? 1 : s === 5 ? -1 : 0
      continue
    }
    const a = x / R
    const sin = Math.sin(a)
    const cos = Math.cos(a)
    p[i] = R * sin
    p[i + 1] = y
    p[i + 2] = z + R * (1 - cos)
    if (s === 4) {
      n[i] = -sin
      n[i + 1] = 0
      n[i + 2] = cos
    } else if (s === 5) {
      n[i] = sin
      n[i + 1] = 0
      n[i + 2] = -cos
    } else if (s === 0 || s === 1) {
      const sign = s === 0 ? 1 : -1
      n[i] = sign * cos
      n[i + 1] = 0
      n[i + 2] = sign * sin
    }
  }
  position.needsUpdate = true
  normal.needsUpdate = true
  slab.geometry.computeBoundingSphere()
}
