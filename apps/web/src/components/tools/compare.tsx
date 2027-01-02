"use client"

import { useEffect, useState } from "react"
import { MoveHorizontal, ZoomIn, ZoomOut } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { useObjectUrlRef } from "@/hooks/use-object-url-ref"
import { readImageInfo } from "@/lib/image/image"

/** The line can be put anywhere, from "all after" to "all before" */
const START = 50
const ZOOM = 4

/**
 * Two pictures on top of each other with a line between them: the old one on the left, the new one on
 * the right. The line is a native range input stretched over the picture, so a finger, a mouse, the
 * arrow keys and a screen reader all work it. "Look closer" shows the pictures four times bigger,
 * around the point under the finger.
 */
export function ComparePictures({ before, after, className }: { before: Blob; after: Blob; className?: string }) {
  const [line, setLine] = useState(START)
  const [close, setClose] = useState(false)
  const [point, setPoint] = useState({ x: 50, y: 50 })
  const beforeRef = useObjectUrlRef<HTMLImageElement>(before)
  const afterRef = useObjectUrlRef<HTMLImageElement>(after)
  const [aspect, setAspect] = useState<number | null>(null)

  useEffect(() => {
    let current = true
    readImageInfo(after)
      .then((info) => current && setAspect(info.width / info.height))
      .catch(() => {})
    return () => {
      current = false
    }
  }, [after])

  const picture = "pointer-events-none absolute inset-0 size-full object-contain select-none"
  const zoomed: React.CSSProperties = close
    ? { scale: String(ZOOM), transformOrigin: `${point.x}% ${point.y}%`, imageRendering: "pixelated" }
    : { scale: "1", transformOrigin: `${point.x}% ${point.y}%` }

  const follow = (event: React.PointerEvent<HTMLInputElement>) => {
    if (!close) return
    const box = event.currentTarget.getBoundingClientRect()
    setPoint({ x: ((event.clientX - box.left) / box.width) * 100, y: Math.min(100, Math.max(0, ((event.clientY - box.top) / box.height) * 100)) })
  }

  return (
    <div className={cn("w-full", className)}>
      <div
        className="tm-checker relative mx-auto max-w-full overflow-hidden rounded-xs border"
        // as wide as it can be without getting taller than 60% of the screen
        style={{ aspectRatio: aspect ?? 4 / 3, width: `min(100%, calc(min(26rem, 60svh) * ${aspect ?? 4 / 3}))` }}
      >
        <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${line}%)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a temporary local picture */}
          <img ref={afterRef} alt="" draggable={false} className={picture} style={zoomed} />
        </div>
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - line}% 0 0)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a temporary local picture */}
          <img ref={beforeRef} alt="" draggable={false} className={picture} style={zoomed} />
        </div>
        <span aria-hidden="true" className={cn("type-figures pointer-events-none absolute top-2 left-2 rounded-xs bg-foreground px-1.5 py-0.5 text-background transition-opacity", line < 18 && "opacity-0")}>
          Before
        </span>
        <span aria-hidden="true" className={cn("type-figures pointer-events-none absolute top-2 right-2 rounded-xs bg-foreground px-1.5 py-0.5 text-background transition-opacity", line > 82 && "opacity-0")}>
          After
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={line}
          aria-label="Compare before and after"
          aria-valuetext={`${line}% before, ${100 - line}% after`}
          onChange={(event) => setLine(Number(event.target.value))}
          onPointerMove={follow}
          onPointerDown={follow}
          className={cn("peer absolute inset-0 m-0 size-full cursor-ew-resize opacity-0", close ? "touch-none" : "touch-pan-y")}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-background shadow-[0_0_0_1px_var(--foreground)] peer-focus-visible:[&>span]:ring-3 peer-focus-visible:[&>span]:ring-ring"
          style={{ left: `${line}%` }}
        >
          <span className="absolute top-1/2 left-1/2 flex size-9 -translate-1/2 items-center justify-center rounded-sm border border-foreground bg-card text-foreground">
            <MoveHorizontal className="size-4" />
          </span>
        </span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-left text-sm text-muted-foreground">{close ? "Move over the picture to look around." : "Drag the line to compare."}</p>
        <Button variant="ghost" size="sm" aria-pressed={close} onClick={() => setClose((on) => !on)}>
          {close ? <ZoomOut /> : <ZoomIn />}
          {close ? "Whole picture" : "Look closer"}
        </Button>
      </div>
    </div>
  )
}
