import type { CSSProperties, ReactNode } from "react"
import type { CategoryId } from "@/lib/tools"
import { fitPoints, freeCorners, freeSlab, r4 } from "./layout"
import type { SlabShape } from "./pose"
import { FileLabel, SlabBody, vars } from "./slab-parts"
import type { FaceId } from "./specs"

export interface SlabProps {
  shape: SlabShape
  /** a face from faces.ts, or your own content (a thumbnail, a file name) */
  face?: FaceId | ReactNode
  /** the category whose colour runs down the visible edge; null/undefined = no spine */
  spine?: CategoryId | null
  phantom?: boolean
  /** the file type written in the ink block of a "file-type" face, e.g. "PDF" */
  ext?: string
  /** thickness in px (default 4) */
  thickness?: number
  className?: string
  style?: CSSProperties
}

/** Fit one sheet so the box is exactly as wide as its drawing: the box's aspect is the drawing's. */
const FITS = new Map<SlabShape, { fw: number; ox: number; oy: number; aspect: number }>()
function soloFit(shape: SlabShape) {
  const hit = FITS.get(shape)
  if (hit) return hit
  const f = freeSlab("solo", shape, 0.08, 0, 0)
  // centre the sheet on the pivot
  const sheet = { ...f, y: -f.h / 2 }
  const pts = freeCorners(sheet)
  let aspect = 1
  let fit = fitPoints(pts, aspect, [0, 0, 1, 1], 1.04)
  for (let pass = 0; pass < 4; pass++) {
    aspect = fit.perCqh / fit.perCqw
    fit = fitPoints(pts, aspect, [0, 0, 1, 1], 1.04)
  }
  const out = { fw: r4(fit.perCqw), ox: r4(fit.ox), oy: r4(fit.oy), aspect: r4(aspect) }
  FITS.set(shape, out)
  return out
}

/**
 * One paper sheet in the drawing pose (face, thickness edge, top edge, optional spine or phantom
 * outline). Its width comes from className/style (96px by default); its height follows the drawing.
 * Server-safe, CSS only, aria-hidden.
 */
export function Slab({ shape, face, spine, phantom, ext, thickness = 4, className, style }: SlabProps) {
  const fit = soloFit(shape)
  const f = freeSlab("solo", shape, 0, 0, 0)
  return (
    <div
      className={["stk-solo", className].filter(Boolean).join(" ")}
      data-cat={spine ?? undefined}
      aria-hidden="true"
      style={{
        ...vars({
          "--solo-aspect": fit.aspect,
          "--solo-fw": fit.fw,
          "--solo-ox": fit.ox,
          "--solo-oy": fit.oy,
          "--solo-t": `${thickness}px`,
        }),
        ...style,
      }}
    >
      <div className="stk-view">
        <div className="stk">
          <div
            className="stk-slab"
            data-solo=""
            data-phantom={phantom ? "" : undefined}
            data-spine={spine ? "" : undefined}
            style={vars({ "--w": f.w, "--h": f.h })}
          >
            <SlabBody face={face} shape={shape} phantom={phantom} spine={Boolean(spine)}>
              {ext ? <FileLabel file={{ ext }} shape={shape} /> : null}
            </SlabBody>
          </div>
        </div>
      </div>
    </div>
  )
}
