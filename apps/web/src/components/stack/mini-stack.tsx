import { miniGeom, specCategory } from "./layout"
import { SlabBody, vars } from "./slab-parts"
import type { StackSpec } from "./specs"

export interface MiniStackProps {
  spec: StackSpec
  size: 48 | 72 | 120 | 160 | 220
  className?: string
}

/**
 * A small closed drawing of a file: its first three sheets with the front face showing, so a category
 * is recognised by form rather than colour. Server-safe and CSS only. It opens (full motion only)
 * while an ancestor with the class "group/stack" is hovered or has keyboard focus.
 */
export function MiniStack({ spec, size, className }: MiniStackProps) {
  const g = miniGeom(spec, size)
  const category = specCategory(spec)
  const fine = size >= 120
  return (
    <div
      className={["stk-mini", className].filter(Boolean).join(" ")}
      data-cat={category ?? undefined}
      aria-hidden="true"
      style={vars({ "--mini": `${size}px` })}
    >
      <div
        className="stk-view"
        style={vars({
          "--stk-persp": `${Math.round(size * 2.84)}px`,
          "--stk-u": `${g.u}px`,
          "--px": `${(size / 2 - g.ox * g.u).toFixed(2)}px`,
          "--py": `${(size / 2 - g.oy * g.u).toFixed(2)}px`,
          "--stk-gap": g.gap,
          "--stk-n": g.slabs.length,
          "--stk-sumt": g.sumT,
          "--stk-floor": g.floorY,
          "--stk-explode-rest": 0.25,
          "--sh-x": g.shadow.x,
          "--sh-y": g.shadow.y,
          "--sh-len": g.shadow.len,
          "--sh-wid": g.shadow.wid,
          "--sh-rot": `${g.shadow.rot}deg`,
          "--sh-skew": `${g.shadow.skew}deg`,
        })}
      >
        <div className="stk-shadow" />
        <div className="stk">
          {g.slabs.map((s) => (
            <div
              key={s.layer.id}
              className="stk-slab"
              data-phantom={s.layer.phantom ? "" : undefined}
              data-spine={s.i === 0 ? "" : undefined}
              style={vars({ "--i": s.i, "--w": s.w, "--h": s.h, "--t": s.t, "--behind": s.behind, "--lift": s.lift })}
            >
              <SlabBody face={s.layer.face} shape={s.shape} phantom={s.layer.phantom} spine={s.i === 0} seed={s.i} fine={fine} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
