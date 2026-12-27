/**
 * The parts of one paper sheet, shared by every CSS drawing: the front face (paper + face art), the
 * thickness on the visible right edge, the top edge, the category spine and, for a phantom, the
 * dash-double-dot outline. Server-safe: no hooks, no state.
 */
import type { CSSProperties, ReactNode } from "react"
import { faceHeight, faceMarkup, fileTypeBlock } from "./faces"
import type { FaceId } from "./specs"
import type { SlabShape } from "./pose"
import { SHAPE_SIZE } from "./pose"

/** The ISO 128 dash-double-dot ("phantom") outline, drawn in screen pixels so the dashes stay even. */
export function PhantomOutline() {
  return (
    <svg className="stk-phantom" aria-hidden="true" focusable="false">
      <rect className="stk-phantom-rect" />
    </svg>
  )
}

/** Inline face art. The markup is our own static shapes (faces.ts), never user input. */
export function FaceArt({ face, shape, seed, fine = true }: { face: FaceId; shape: SlabShape; seed?: number; fine?: boolean }) {
  const { w, h } = SHAPE_SIZE[shape]
  const vh = faceHeight(w, h)
  return (
    <svg
      className="stk-art"
      viewBox={`0 0 300 ${vh}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: faceMarkup(face, vh, { seed, fine }) }}
    />
  )
}

export interface SlabBodyProps {
  face?: FaceId | ReactNode
  shape: SlabShape
  phantom?: boolean
  /** show the category spine (its colour comes from the drawing's data-cat) */
  spine?: boolean
  /** a 1px span at the leader-dot point, measured for the leader lines */
  anchor?: boolean
  seed?: number
  fine?: boolean
  /** extra content on the face (file names, captions) */
  children?: ReactNode
  /** keep the art of a phantom visible as a faint ghost (the active phantom of a drawing) */
  ghost?: boolean
}

export function SlabBody({ face, shape, phantom, spine, anchor, seed, fine, children, ghost }: SlabBodyProps) {
  const art =
    typeof face === "string" ? <FaceArt face={face as FaceId} shape={shape} seed={seed} fine={fine} /> : (face ?? null)
  return (
    <>
      <div className="stk-face" data-ghost={phantom && ghost ? "" : undefined}>
        {phantom && !ghost ? null : art}
        {children}
        {phantom ? <PhantomOutline /> : null}
        {anchor ? <span className="stk-anchor" data-stk-anchor="" /> : null}
      </div>
      {phantom ? null : (
        <>
          <div className="stk-edge">{spine ? <span className="stk-spine" /> : null}</div>
          <div className="stk-top" />
        </>
      )}
    </>
  )
}

/** The file name and extension block on a file-type face, as HTML text (faces.ts draws shapes only). */
export function FileLabel({ file, shape = "page" }: { file: { ext: string; name?: string }; shape?: SlabShape }) {
  const vh = faceHeight(SHAPE_SIZE[shape].w, SHAPE_SIZE[shape].h)
  const b = fileTypeBlock(vh)
  const r4 = (n: number) => Math.round(n * 1e4) / 1e4
  return (
    <>
      {file.name ? (
        <span className="stk-file-name" style={vars({ "--fy": r4(b.y / vh - 0.11) })}>
          {file.name}
        </span>
      ) : null}
      <span
        className="stk-file-ext"
        style={vars({ "--bx": r4(b.x / 300), "--by": r4(b.y / vh), "--bw": r4(b.w / 300), "--bh": r4(b.h / vh) })}
      >
        {file.ext}
      </span>
    </>
  )
}

/** Inline CSS variables (the React style type does not know custom properties). */
export function vars(v: Record<string, string | number | undefined>): CSSProperties {
  const out: Record<string, string> = {}
  for (const [k, val] of Object.entries(v)) if (val !== undefined) out[k] = String(val)
  return out as CSSProperties
}
