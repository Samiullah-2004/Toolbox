"use client"

import { useEffect, useRef, useState } from "react"
import { FlipHorizontal2, FlipVertical2, RefreshCw, RotateCcw, RotateCw, Undo2 } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { asJob, EditorWorkspace, type EditorProps } from "@/components/tools/editor-workspace"
import { NumberField, QuickPicks } from "@/components/tools/fields"
import { baseName, useOpenPicture } from "@/components/tools/image/picture-parts"
import { Notice, SliderField } from "@/components/tools/media/media-parts"
import { Files, Shell } from "@/components/tools/server/parts"
import { Skeleton } from "@/components/tools/tool-skeleton"
import { ActionButton } from "@/components/tools/workspace-parts"
import { drawTurned, frameOf, largestBox, moveBox, resizeBox, sizeBox, turn, unturned, wholePixels, type Box, type Handle, type Turned } from "@/lib/image/crop"
import { extensionFor, ImageError, typeOfImage, type ImageType } from "@/lib/image/image"
import type { OpenedPicture } from "@/lib/image/open"
import { detectKind, type Tool } from "@/lib/tools"

const shapes = [
  { value: "free", title: "Free", ratio: null },
  { value: "square", title: "Square", detail: "1:1", ratio: 1 },
  { value: "circle", title: "Circle", ratio: 1 },
  { value: "portrait", title: "Portrait", detail: "4:5", ratio: 4 / 5 },
  { value: "story", title: "Story", detail: "9:16", ratio: 9 / 16 },
  { value: "wide", title: "Wide", detail: "16:9", ratio: 16 / 9 },
  { value: "photo", title: "Photo", detail: "3:2", ratio: 3 / 2 },
  { value: "paper", title: "A4 page", ratio: 210 / 297 },
]

/** The longest side of the picture on screen, in canvas pixels: sharp on any phone, and quick to redraw */
const PREVIEW_SIDE = 1600

function CropEditor(props: EditorProps) {
  const { files, chooseFiles } = props
  const opened = useOpenPicture(files[0])
  if (opened && "picture" in opened) return <CropBoard {...props} picture={opened.picture} />
  return (
    <div className="space-y-4 p-4 sm:p-6">
      {opened ? (
        <>
          <Notice tone="error">{opened.problem}</Notice>
          <Button variant="outline" onClick={chooseFiles}>
            <RefreshCw />
            Choose another picture
          </Button>
        </>
      ) : (
        <Skeleton className="h-96 rounded-md" role="status" aria-busy="true" aria-label="Opening your picture" />
      )}
    </div>
  )
}

function CropBoard({ picture, ...props }: EditorProps & { picture: OpenedPicture }) {
  const { tool, files, onRun } = props
  const file = files[0]
  const [turned, setTurned] = useState<Turned>(unturned)
  const [shape, setShape] = useState("free")
  const [box, setBox] = useState<Box | null>(null)
  const ratio = shapes.find((s) => s.value === shape)!.ratio
  const round = shape === "circle"
  const frame = frameOf(picture, turned)
  const crop = box ?? largestBox(frame, ratio)
  const result = wholePixels(crop, frame)
  const changed = result.w !== frame.width || result.h !== frame.height || round || turned.turns !== 0 || turned.flipX || turned.flipY || turned.tilt !== 0

  const pickShape = (value: string) => {
    setShape(value)
    setBox(null) // the largest box of the new shape
  }
  const turnBy = (direction: 1 | -1) => {
    setTurned(turn(turned, direction))
    setBox(null)
  }

  const run = () =>
    onRun({
      working: "Cropping your picture",
      run: async (signal) => {
        // a circle has see-through corners, and so may any picture that isn't a JPG
        const type: ImageType = round ? "image/png" : detectKind(file) === "image" ? typeOfImage(file) : detectKind(file) === "heic" ? "image/jpeg" : "image/png"
        const bitmap = await picture.pixels(picture.width, picture.height)
        signal.throwIfAborted()
        const canvas = document.createElement("canvas")
        canvas.width = result.w
        canvas.height = result.h
        const context = canvas.getContext("2d")!
        context.imageSmoothingQuality = "high"
        if (type === "image/jpeg") {
          context.fillStyle = "#ffffff"
          context.fillRect(0, 0, result.w, result.h)
        }
        if (round) {
          context.beginPath()
          context.arc(result.w / 2, result.h / 2, Math.min(result.w, result.h) / 2, 0, Math.PI * 2)
          context.clip()
        }
        context.translate(-result.x, -result.y)
        drawTurned(context, bitmap, turned)
        bitmap.close()
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.95))
        if (!blob) throw new ImageError("This picture is too big for your device's memory. Crop a smaller part.")
        // a browser that can't write WebP gives a PNG: name the file for what it is
        const saved = blob.type as ImageType
        return {
          bytes: new Uint8Array(await blob.arrayBuffer()),
          fileName: `${baseName(file.name)} (${round ? "circle" : "cropped"}).${extensionFor[saved] ?? "png"}`,
          type: blob.type,
          summary: `${result.w} × ${result.h} pixels, cut from ${picture.width} × ${picture.height}.${round ? " The corners are see-through." : ""}`,
        }
      },
    })

  return (
    <Shell
      tool={tool}
      action={
        <ActionButton ready={changed} onClick={run} hint="Drag a corner, pick a shape or turn the picture first">
          {tool.actionLabel}
        </ActionButton>
      }
    >
      <Files {...props} detail={() => `${picture.width} × ${picture.height}`} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:items-start">
        <CropStage picture={picture} turned={turned} ratio={ratio} round={round} crop={crop} onCrop={setBox} />
        <div className="space-y-5">
          <QuickPicks label="Shape" value={shape} onPick={pickShape} picks={shapes.map(({ value, title, detail }) => ({ value, title, detail }))} />
          <div className="flex items-start gap-2">
            <NumberField label="Width" unit="px" value={result.w} max={frame.width} onChange={(w) => setBox(sizeBox(crop, "w", w, ratio, frame))} />
            <NumberField label="Height" unit="px" value={result.h} max={frame.height} onChange={(h) => setBox(sizeBox(crop, "h", h, ratio, frame))} />
          </div>
          <div>
            <p className="type-label">Turn and flip</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => turnBy(-1)}>
                <RotateCcw />
                Turn left
              </Button>
              <Button variant="outline" onClick={() => turnBy(1)}>
                <RotateCw />
                Turn right
              </Button>
              <Button variant="outline" aria-pressed={turned.flipX} className={cn(turned.flipX && "border-foreground bg-hover")} onClick={() => setTurned({ ...turned, flipX: !turned.flipX })}>
                <FlipVertical2 />
                Mirror
              </Button>
              <Button variant="outline" aria-pressed={turned.flipY} className={cn(turned.flipY && "border-foreground bg-hover")} onClick={() => setTurned({ ...turned, flipY: !turned.flipY })}>
                <FlipHorizontal2 />
                Upside down
              </Button>
            </div>
          </div>
          <SliderField
            id="crop-tilt"
            label="Straighten"
            value={turned.tilt}
            min={-45}
            max={45}
            step={0.5}
            display={`${turned.tilt > 0 ? "+" : ""}${turned.tilt}°`}
            onChange={(tilt) => setTurned({ ...turned, tilt })}
          />
          <Button
            variant="ghost"
            disabled={!changed && shape === "free"}
            onClick={() => {
              setTurned(unturned)
              pickShape("free")
            }}
          >
            <Undo2 />
            Start again
          </Button>
        </div>
      </div>
    </Shell>
  )
}

const handles: { id: Handle; place: string; cursor: string }[] = [
  { id: "nw", place: "left-0 top-0", cursor: "cursor-nwse-resize" },
  { id: "ne", place: "left-full top-0", cursor: "cursor-nesw-resize" },
  { id: "se", place: "left-full top-full", cursor: "cursor-nwse-resize" },
  { id: "sw", place: "left-0 top-full", cursor: "cursor-nesw-resize" },
  { id: "n", place: "left-1/2 top-0", cursor: "cursor-ns-resize" },
  { id: "s", place: "left-1/2 top-full", cursor: "cursor-ns-resize" },
  { id: "w", place: "left-0 top-1/2", cursor: "cursor-ew-resize" },
  { id: "e", place: "left-full top-1/2", cursor: "cursor-ew-resize" },
]

/** The picture with the crop box on it. Drag inside the box to move it, or a corner or side to change its size. */
function CropStage({
  picture,
  turned,
  ratio,
  round,
  crop,
  onCrop,
}: {
  picture: OpenedPicture
  turned: Turned
  ratio: number | null
  round: boolean
  crop: Box
  onCrop: (box: Box) => void
}) {
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [small, setSmall] = useState<ImageBitmap | null>(null)
  const frame = frameOf(picture, turned)

  useEffect(() => {
    let current = true
    let made: ImageBitmap | null = null
    const scale = Math.min(1, PREVIEW_SIDE / Math.max(picture.width, picture.height))
    picture
      .pixels(Math.max(1, Math.round(picture.width * scale)), Math.max(1, Math.round(picture.height * scale)))
      .then((bitmap) => {
        made = bitmap
        if (current) setSmall(bitmap)
        else bitmap.close()
      })
      .catch(() => {})
    return () => {
      current = false
      made?.close()
    }
  }, [picture])

  useEffect(() => {
    const element = canvas.current
    if (!element || !small?.width) return
    const size = frameOf(small, turned)
    element.width = size.width
    element.height = size.height
    drawTurned(element.getContext("2d")!, small, turned)
  }, [small, turned])

  const drag = (event: React.PointerEvent<HTMLElement>, handle: Handle | null) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const target = event.currentTarget
    target.setPointerCapture(event.pointerId)
    target.closest<HTMLElement>("[data-crop]")?.focus({ preventScroll: true })
    const perPixel = frame.width / stage.current!.getBoundingClientRect().width
    const from = { x: event.clientX, y: event.clientY }
    const onMove = (e: PointerEvent) => {
      const dx = (e.clientX - from.x) * perPixel
      const dy = (e.clientY - from.y) * perPixel
      onCrop(handle ? resizeBox(crop, handle, dx, dy, ratio, frame) : moveBox(crop, dx, dy, frame))
    }
    const onEnd = () => {
      target.removeEventListener("pointermove", onMove)
      target.removeEventListener("pointerup", onEnd)
      target.removeEventListener("pointercancel", onEnd)
    }
    target.addEventListener("pointermove", onMove)
    target.addEventListener("pointerup", onEnd)
    target.addEventListener("pointercancel", onEnd)
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = Math.max(1, Math.round((event.shiftKey ? 0.1 : 0.01) * frame.width))
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    if (moves[event.key]) onCrop(moveBox(crop, ...moves[event.key], frame))
    else if (event.key === "+" || event.key === "=" || event.key === "-") {
      const grow = event.key === "-" ? -step : step
      onCrop(sizeBox(crop, "w", Math.max(16, crop.w + grow), ratio ?? crop.w / crop.h, frame))
    } else return
    event.preventDefault()
  }

  const place: React.CSSProperties = {
    left: `${(crop.x / frame.width) * 100}%`,
    top: `${(crop.y / frame.height) * 100}%`,
    width: `${(crop.w / frame.width) * 100}%`,
    height: `${(crop.h / frame.height) * 100}%`,
  }

  return (
    // room around the picture, so the corners can be grabbed and a phone can still scroll
    <div className="rounded-md bg-muted p-6">
      <div
        ref={stage}
        className="relative mx-auto max-w-full"
        style={{ aspectRatio: `${frame.width} / ${frame.height}`, width: `min(100%, calc(min(32rem, 58svh) * ${frame.width / frame.height}))` }}
      >
        <canvas ref={canvas} aria-hidden="true" className={cn("tm-checker absolute inset-0 size-full transition-opacity duration-[var(--dur-3)]", !small && "opacity-0")} />
        {/* everything outside the box is dimmed */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <span className={cn("absolute shadow-[0_0_0_200vmax_rgb(0_0_0/0.6)]", round && "rounded-full")} style={place} />
        </div>
        <div
          data-crop
          tabIndex={0}
          role="group"
          aria-label={`Crop box, ${Math.round(crop.w)} by ${Math.round(crop.h)} pixels. Arrow keys move it, plus and minus change its size.`}
          onKeyDown={onKeyDown}
          onPointerDown={(event) => drag(event, null)}
          className="absolute cursor-move touch-none border border-white shadow-[0_0_0_1px_rgb(0_0_0/0.6)] outline-none focus-visible:ring-3 focus-visible:ring-ring"
          style={place}
        >
          {/* thirds: put what matters on a line or a crossing */}
          <span aria-hidden="true" className="absolute inset-y-0 left-1/3 w-1/3 border-x border-white/50" />
          <span aria-hidden="true" className="absolute inset-x-0 top-1/3 h-1/3 border-y border-white/50" />
          {round && <span aria-hidden="true" className="absolute inset-0 rounded-full border border-white" />}
          {handles.map(({ id, place, cursor }) => (
            <span key={id} aria-hidden="true" onPointerDown={(event) => drag(event, id)} className={cn("absolute flex size-11 -translate-1/2 touch-none items-center justify-center", place, cursor)}>
              <span className={cn("rounded-xs border border-black bg-white", id.length === 2 ? "size-4" : id === "n" || id === "s" ? "h-2 w-5" : "h-5 w-2")} />
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

const nextTools = ["convert-image", "compress-image", "images-to-pdf", "resize-image", "remove-background"]

export const CropImageWorkspace = ({ tool }: { tool: Tool }) => <EditorWorkspace tool={tool} Editor={CropEditor} toJob={asJob} next={nextTools} />
