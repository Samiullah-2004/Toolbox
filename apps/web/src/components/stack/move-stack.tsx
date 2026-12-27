import type { CategoryId } from "@/lib/tools"
import { ArrivalScope } from "./arrival-scope"
import { fitPoints, fitStyle, fitVars, freeCorners, freeSlab, r4, type FreeSlab } from "./layout"
import { POSE, SHAPE_SIZE, slabThickness, type SlabShape } from "./pose"
import { FaceArt, FileLabel, SlabBody, vars } from "./slab-parts"
import type { FaceId, MoveId } from "./specs"

export interface MoveStackProps {
  move: MoveId
  phase: "before" | "after"
  /** "sticky": fills its parent's height (the sticky stage); "row": 200px tall */
  size: "sticky" | "row"
  /** true: arrives on mount; "view": arrives when 35% visible (once). Calm: at rest from the start */
  arrival?: boolean | "view"
  className?: string
}

/* ---------- The five drawings: each sheet's place before and after ---------- */

interface Place {
  x: number
  z: number
  /** offset of the top edge from the resting top (negative = up) */
  dy?: number
  turn?: number
  /** 0–1: how far the sheet fades toward the ground */
  dim?: number
  /** thickness in this phase (units) */
  t?: number
}

interface Sheet {
  key: string
  shape: SlabShape
  face: FaceId
  t: number
  /** the category spine: always, or only once the move has happened */
  spine?: boolean | "after"
  /** a two-sided sheet (re-make): the back face shows this file instead */
  flip?: { front: FileName; back: FileName }
  before: Place
  after: Place
}

interface FileName {
  name: string
  ext: string
}

interface Caption {
  key: string
  text: string
  show: "before" | "after"
  x: number
  y: number
  z: number
}

interface Dimension {
  key: string
  show: "before" | "after"
  /** the line runs along the depth on the right-hand side, from z0 back to z1, at floor + y */
  x: number
  y: number
  z0: number
  z1: number
}

interface MoveDrawing {
  category: CategoryId
  sheets: Sheet[]
  captions: Caption[]
  dims: Dimension[]
}

const COS = Math.cos((34 * Math.PI) / 180)
const SIN = Math.sin((34 * Math.PI) / 180)

/** A point given in screen-aligned terms (X across the screen, Zw into it) in the stack's own axes. */
function world(X: number, Zw: number) {
  return { x: X * COS + Zw * SIN, z: -X * SIN + Zw * COS }
}

/** Front-face z of each sheet of a stack (thicknesses `ts`) at `explode`, centred on the pivot. */
function stackZs(ts: readonly number[], explode: number) {
  const gap = POSE.gap * explode
  const depth = ts.reduce((a, b) => a + b, 0) + gap * (ts.length - 1)
  const out: number[] = []
  let z = depth / 2
  for (const t of ts) {
    out.push(z)
    z -= t + gap
  }
  return { zs: out, depth }
}

const PDF_FACES: FaceId[] = ["letter", "cv", "table", "scan", "signature"]
const PDF_SHARES = [0.028, 0.056, 0.083, 0.667, 0.167]

function takeApart(): MoveDrawing {
  const W = SHAPE_SIZE.page.w
  const H = SHAPE_SIZE.page.h
  const ts = PDF_SHARES.map(slabThickness)
  const { zs } = stackZs(ts, 0.15)
  return {
    category: "pdf",
    sheets: PDF_FACES.map((face, i) => {
      const after = world((i - 2) * 0.62 * W, 0.6 - i * 0.3)
      return {
        key: `p${i}`,
        shape: "page" as const,
        face,
        t: ts[i],
        spine: i >= 1 && i <= 3 ? ("after" as const) : false,
        before: { x: 0, z: zs[i] },
        after: { x: after.x, z: after.z, turn: 28, dy: i >= 1 && i <= 3 ? -0.12 * H : 0, dim: i === 0 || i === 4 ? 0.5 : 0 },
      }
    }),
    captions: [],
    dims: [],
  }
}

function liftOut(): MoveDrawing {
  const W = SHAPE_SIZE.frame.w
  const ts = [0.891, 0.107, 0.002].map(slabThickness)
  const { zs } = stackZs(ts, 0.6)
  const out = world(1.1 * W, 0)
  const sound = { x: out.x, z: zs[1] + out.z }
  const stripBottom = SHAPE_SIZE.frame.h / 2 // the floor (sheets stand on it)
  return {
    category: "video",
    sheets: [
      { key: "pictures", shape: "frame", face: "video-frame", t: ts[0], before: { x: 0, z: zs[0] }, after: { x: 0, z: zs[0], dim: 0.4 } },
      {
        key: "sound",
        shape: "strip",
        face: "waveform",
        t: ts[1],
        spine: true,
        before: { x: 0, z: zs[1] },
        after: { x: sound.x, z: sound.z, dy: 0.1 * SHAPE_SIZE.frame.h },
      },
      { key: "facts", shape: "strip", face: "facts", t: ts[2], before: { x: 0, z: zs[2] }, after: { x: 0, z: zs[2], dim: 0.4 } },
    ],
    captions: [{ key: "mp3", text: "lecture.mp3 · 44 MB", show: "after", x: sound.x, y: stripBottom + 0.1 * SHAPE_SIZE.frame.h + 0.3, z: sound.z }],
    dims: [],
  }
}

function squeeze(): MoveDrawing {
  const W = SHAPE_SIZE.page.w
  // thickness is drawn 3.5× here, so the squeeze reads at this size (the proportions are kept)
  const K = 3.5
  const before = PDF_SHARES.map((s) => slabThickness(s) * K)
  const after = before.map((t, i) => (i === 3 ? slabThickness(0.15) * K : t))
  const b = stackZs(before, 0.03)
  const a = stackZs(after, 0.03)
  const floor = SHAPE_SIZE.page.h / 2
  return {
    category: "pdf",
    sheets: PDF_FACES.map((face, i) => ({
      key: `p${i}`,
      shape: "page" as const,
      face,
      t: before[i],
      spine: i === 3,
      before: { x: 0, z: b.zs[i], t: before[i] },
      after: { x: 0, z: a.zs[i], t: after[i] },
    })),
    captions: [
      { key: "before", text: "3.6 MB", show: "before", x: W / 2, y: floor + 0.5, z: 0 },
      { key: "after", text: "1.2 MB", show: "after", x: W / 2, y: floor + 0.5, z: 0 },
    ],
    dims: [
      { key: "before", show: "before", x: W / 2, y: 0.1, z0: b.depth / 2, z1: -b.depth / 2 },
      { key: "after", show: "after", x: W / 2, y: 0.1, z0: a.depth / 2, z1: -a.depth / 2 },
    ],
  }
}

function putTogether(): MoveDrawing {
  const W = SHAPE_SIZE.page.w
  const faces: FaceId[] = ["letter", "cv", "table", "scan", "signature"]
  const ts = [0.03, 0.06, 0.08, 0.2, 0.12].map(slabThickness)
  const groupA = [0, 1, 2]
  const groupB = [3, 4]
  const za = stackZs(groupA.map((i) => ts[i]), 0.3).zs
  const zb = stackZs(groupB.map((i) => ts[i]), 0.3).zs
  const left = world(-0.7 * W, 0)
  const right = world(0.7 * W, 0)
  // interleaved: A0, B0, A1, B1, A2
  const order = [0, 3, 1, 4, 2]
  const merged = stackZs(order.map((i) => ts[i]), 0.3).zs
  return {
    category: "pdf",
    sheets: faces.map((face, i) => {
      const inA = groupA.includes(i)
      const base = inA ? left : right
      const z = inA ? za[groupA.indexOf(i)] : zb[groupB.indexOf(i)]
      return {
        key: `p${i}`,
        shape: "page" as const,
        face,
        t: ts[i],
        spine: i === 3,
        before: { x: base.x, z: base.z + z },
        after: { x: 0, z: merged[order.indexOf(i)] },
      }
    }),
    captions: [],
    dims: [],
  }
}

function reMake(): MoveDrawing {
  return {
    category: "image",
    sheets: [
      {
        key: "file",
        shape: "page",
        face: "file-type",
        t: 0.07,
        spine: true,
        flip: { front: { name: "IMG_2041.HEIC", ext: "HEIC" }, back: { name: "IMG_2041.jpg", ext: "JPG" } },
        before: { x: 0, z: 0.035 },
        after: { x: 0, z: 0.035, turn: 180 },
      },
    ],
    captions: [],
    dims: [],
  }
}

const BUILDERS: Record<MoveId, () => MoveDrawing> = {
  "take-apart": takeApart,
  "lift-out": liftOut,
  squeeze,
  "put-together": putTogether,
  "re-make": reMake,
}

interface Prepared {
  drawing: MoveDrawing
  floor: number
  place: Record<"before" | "after", FreeSlab[]>
  tBox: number[]
  fit: ReturnType<typeof fitVars>
}

const CACHE = new Map<string, Prepared>()

function prepare(move: MoveId, size: "sticky" | "row"): Prepared {
  const key = `${move}:${size}`
  const hit = CACHE.get(key)
  if (hit) return hit
  const drawing = BUILDERS[move]()
  let floor = 0
  for (const s of drawing.sheets) floor = Math.max(floor, SHAPE_SIZE[s.shape].h / 2)
  const placeFor = (phase: "before" | "after") =>
    drawing.sheets.map((s) => {
      const p = s[phase]
      return freeSlab(s.key, s.shape, p.t ?? s.t, floor, p.z, { dx: p.x, dy: p.dy, turnDeg: p.turn })
    })
  const place = { before: placeFor("before"), after: placeFor("after") }
  const tBox = drawing.sheets.map((s) => Math.max(s.before.t ?? s.t, s.after.t ?? s.t))
  const pts: [number, number, number][] = []
  for (const f of [...place.before, ...place.after]) pts.push(...freeCorners(f))
  for (const c of drawing.captions) pts.push([c.x - 1, c.y + 0.3, c.z], [c.x + 1, c.y + 0.3, c.z])
  const aspect = size === "row" ? 2.2 : 0.9
  const fit = fitVars(fitPoints(pts, aspect, [0.04, 0.06, 0.96, 0.94], 1.06))
  const out = { drawing, floor, place, tBox, fit }
  CACHE.set(key, out)
  return out
}

/**
 * One of the five moves as a drawing (CSS only, aria-hidden). Change `phase` to play it: the sheets
 * move in 700ms with a 50ms stagger (full motion only). In calm the parent shows both phases side by side.
 */
export function MoveStack({ move, phase, size, arrival, className }: MoveStackProps) {
  const { drawing, floor, place, tBox, fit } = prepare(move, size)
  const n = drawing.sheets.length
  const viewStyle = vars({ "--stk-move-dur": `${700 - 50 * (n - 1)}ms` })
  const content = (
      <div className="stk">
        {drawing.sheets.map((s, i) => {
          const f = place[phase][i]
          const p = s[phase]
          return (
            <div
              key={s.key}
              className="stk-slab"
              data-free=""
              data-spine={s.spine === true || (s.spine === "after" && phase === "after") ? "" : undefined}
              data-flip={s.flip ? "" : undefined}
              style={vars({
                "--i": i,
                "--w": f.w,
                "--h": f.h,
                "--x": f.x,
                "--y": f.y,
                "--z": f.z,
                "--turn": f.turn,
                "--tb": r4(tBox[i]),
                "--ts": r4((p.t ?? s.t) / tBox[i]),
                "--dim": p.dim ?? 0,
              })}
            >
              <SlabBody face={s.face} shape={s.shape} spine={Boolean(s.spine)} seed={i}>
                {s.flip ? <FileLabel file={s.flip.front} /> : null}
              </SlabBody>
              {s.flip ? (
                <>
                  <div className="stk-face stk-back">
                    <FaceArt face={s.face} shape={s.shape} seed={7} />
                    <FileLabel file={s.flip.back} />
                  </div>
                  <div className="stk-edge stk-edge-l">{s.spine ? <span className="stk-spine" /> : null}</div>
                </>
              ) : null}
            </div>
          )
        })}
        {drawing.dims.map((d) => (
          <div
            key={d.key}
            className="stk-dimline"
            data-show={d.show}
            style={vars({ "--x": d.x, "--y": d.y, "--z": d.z0, "--len": r4(d.z0 - d.z1) })}
          />
        ))}
        {drawing.captions.map((c) => (
          <div key={c.key} className="stk-bill" data-show={c.show} style={vars({ "--x": c.x, "--y": c.y, "--z": c.z })}>
            <span className="stk-bill-text">{c.text}</span>
          </div>
        ))}
      </div>
  )
  return (
    <div
      className={["stk-root stk-move", className].filter(Boolean).join(" ")}
      data-size={size}
      data-move={move}
      data-phase={phase}
      data-cat={drawing.category}
      aria-hidden="true"
      style={vars({ ...fitStyle("a", fit), "--stk-floor": floor })}
    >
      <div className="stk-stage">
        {arrival ? (
          <ArrivalScope arrival={arrival} openMs={900} className="stk-view" style={viewStyle}>
            {content}
          </ArrivalScope>
        ) : (
          <div className="stk-view" style={viewStyle}>
            {content}
          </div>
        )}
      </div>
    </div>
  )
}
