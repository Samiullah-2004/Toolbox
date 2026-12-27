// The tray: an open paper tray drawn in the same pose as every slab on the site, with a slab standing in
// it. The drop zone, the drop overlay and nothing else use it. Server-safe: no hooks, no state; all the
// geometry is computed once per shape from the pose contract (components/stack/pose.ts), so the tray's
// edges recede exactly like the slab's.

import { cn } from "cn"
import { Slab } from "@/components/stack/slab"
import { fitPoints, freeCorners, freeSlab } from "@/components/stack/layout"
import { stagePoint, type SlabShape } from "@/components/stack/pose"
import type { FaceId } from "@/components/stack/specs"
import type { CategoryId } from "@/lib/tools"

/** The slab that stands for each category's files: its sheet shape and its face */
export const categorySlab: Record<CategoryId, { shape: SlabShape; face: FaceId }> = {
  pdf: { shape: "page", face: "letter" },
  video: { shape: "frame", face: "video-frame" },
  audio: { shape: "strip", face: "waveform" },
  image: { shape: "photo", face: "person" },
  speech: { shape: "strip", face: "voice" },
  utility: { shape: "square", face: "qr" },
}

type Pt = [number, number]

interface TrayGeom {
  /** the whole drawing, in px */
  w: number
  h: number
  /** where the slab's own box sits inside it, in px */
  slab: { x: number; y: number; w: number }
  back: string
  floor: string
  front: string
  side: string
  rim: string
}

const cache = new Map<string, TrayGeom>()

/**
 * The Slab component fits one sheet (0.08 units thick, centred on the pivot) into its box with a 1.04
 * margin. Fitting the same points here gives the same camera, so a point of the tray, projected with
 * stagePoint, lands where it would in the slab's own drawing (as fractions of the slab's box).
 */
function trayGeom(shape: SlabShape, trayWidth: number): TrayGeom {
  const key = `${shape}:${trayWidth}`
  const hit = cache.get(key)
  if (hit) return hit

  const sheet = freeSlab("solo", shape, 0.08, 0, 0)
  const pts = freeCorners({ ...sheet, y: -sheet.h / 2 })
  let aspect = 1
  let fit = fitPoints(pts, aspect, [0, 0, 1, 1], 1.04)
  for (let pass = 0; pass < 4; pass++) {
    aspect = fit.perCqh / fit.perCqw
    fit = fitPoints(pts, aspect, [0, 0, 1, 1], 1.04)
  }
  const box = { w: 1, h: 1 / aspect }

  // the tray in the sheet's coordinates (y down, z toward the viewer): a little wider than the sheet,
  // a shallow well in front of and behind it, and a low wall
  const floorY = sheet.h / 2
  const wall = Math.min(0.34, sheet.h * 0.2)
  const X = sheet.w / 2 + 0.32
  const D = 0.62
  const at = (x: number, y: number, z: number): Pt => {
    const p = stagePoint(fit, [x, y, z], box)
    return [p.x, p.y * box.h]
  }
  const rim = { fl: at(-X, floorY - wall, D), fr: at(X, floorY - wall, D), br: at(X, floorY - wall, -D - 0.08), bl: at(-X, floorY - wall, -D - 0.08) }
  const bottom = { fl: at(-X, floorY, D), fr: at(X, floorY, D), br: at(X, floorY, -D - 0.08), bl: at(-X, floorY, -D - 0.08) }

  // everything so far is in "slab box widths"; scale so the tray is trayWidth px wide
  const all = [...Object.values(rim), ...Object.values(bottom)]
  const minX = Math.min(0, ...all.map((p) => p[0]))
  const maxX = Math.max(1, ...all.map((p) => p[0]))
  const minY = Math.min(0, ...all.map((p) => p[1]))
  const maxY = Math.max(box.h, ...all.map((p) => p[1]))
  const trayW = Math.max(...all.map((p) => p[0])) - Math.min(...all.map((p) => p[0]))
  const s = trayWidth / trayW
  const px = ([x, y]: Pt): string => `${((x - minX) * s).toFixed(1)} ${((y - minY) * s).toFixed(1)}`
  const poly = (...p: Pt[]) => `M${p.map(px).join(" L")} Z`

  const geom: TrayGeom = {
    w: Math.round((maxX - minX) * s),
    h: Math.round((maxY - minY) * s),
    slab: { x: Math.round(-minX * s * 10) / 10, y: Math.round(-minY * s * 10) / 10, w: Math.round(s * 10) / 10 },
    // behind the sheet: the floor of the well, and the far rim edges
    floor: poly(bottom.fl, bottom.fr, bottom.br, bottom.bl),
    back: `M${px(rim.fl)} L${px(rim.bl)} L${px(rim.br)}`,
    // in front of the sheet: the near wall and the right-hand wall, filled so they hide the sheet's foot
    front: poly(rim.fl, rim.fr, bottom.fr, bottom.fl),
    side: poly(rim.fr, rim.br, bottom.br, bottom.fr),
    rim: `M${px(rim.fl)} L${px(rim.fr)} L${px(rim.br)}`,
  }
  cache.set(key, geom)
  return geom
}

/**
 * The tray with a slab standing in it. `arrive`: the slab drops into the tray once as it appears (full
 * motion only). Inside an element with class "group", the slab lifts 12px on hover and focus, and 24px
 * while a file is dragged over the page (an ancestor with data-dragging); see motion-tools.css.
 * `hover`: the slab floats 24px above the tray (the drop overlay). `wrong`: the lines turn red.
 */
export function Tray({
  category,
  width = 120,
  maxHeight = 120,
  phantom = false,
  arrive = false,
  hover = false,
  wrong = false,
  className,
}: {
  category?: CategoryId
  /** the tray's drawn width in px */
  width?: number
  /** the whole drawing (tray and standing slab) is never taller than this: tall sheets get a narrower tray */
  maxHeight?: number
  /** an outline slab: a file that isn't here yet */
  phantom?: boolean
  arrive?: boolean
  hover?: boolean
  wrong?: boolean
  className?: string
}) {
  const look = category ? categorySlab[category] : { shape: "page" as const, face: "page-generic" as const }
  const first = trayGeom(look.shape, width)
  const g = first.h > maxHeight ? trayGeom(look.shape, Math.floor((width * maxHeight) / first.h)) : first
  return (
    <span aria-hidden="true" className={cn("tm-tray", wrong && "tm-tray-wrong", className)} style={{ width: g.w, height: g.h }}>
      <svg className="tm-tray-art" viewBox={`0 0 ${g.w} ${g.h}`}>
        <path className="tm-tray-floor" d={g.floor} />
        <path className="tm-tray-phantom" d={g.back} />
      </svg>
      <span className={cn("tm-tray-lift", hover && "tm-tray-hover")} style={{ left: g.slab.x, top: g.slab.y, width: g.slab.w }}>
        <span className="tm-tray-drop" data-arrive={arrive ? "" : undefined} style={{ width: g.slab.w }}>
          <Slab
            shape={look.shape}
            face={phantom ? undefined : look.face}
            spine={phantom ? null : (category ?? null)}
            phantom={phantom}
            style={{ width: g.slab.w }}
          />
        </span>
      </span>
      <svg className="tm-tray-art" viewBox={`0 0 ${g.w} ${g.h}`}>
        <path className="tm-tray-wall" d={g.side} />
        <path className="tm-tray-wall tm-tray-wall-front" d={g.front} />
        <path className="tm-tray-phantom" d={g.front} />
        <path className="tm-tray-phantom" d={g.side} />
        <path className="tm-tray-phantom" d={g.rim} />
      </svg>
    </span>
  )
}
