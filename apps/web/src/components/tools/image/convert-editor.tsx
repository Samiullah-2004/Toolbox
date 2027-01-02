"use client"

import { useEffect, useMemo, useState } from "react"
import { TriangleAlert } from "lucide-react"
import { cn } from "cn"
import { ComparePictures } from "@/components/tools/compare"
import { asJob, EditorWorkspace, type EditorProps } from "@/components/tools/editor-workspace"
import { ColourField, NumberField, QuickPicks } from "@/components/tools/fields"
import { baseName, convertAll, pictureCount, useOpenPicture } from "@/components/tools/image/picture-parts"
import { ChoiceCards, Notice, SliderField } from "@/components/tools/media/media-parts"
import { Files, Shell } from "@/components/tools/server/parts"
import { Skeleton } from "@/components/tools/tool-skeleton"
import { ActionButton } from "@/components/tools/workspace-parts"
import { useObjectUrlRef } from "@/hooks/use-object-url-ref"
import { friendlyError } from "@/lib/errors"
import { formatBytes } from "@/lib/format"
import { canSave, convertPicture, type Converted, type ConvertSettings } from "@/lib/image/convert"
import { defaultTrace, outputSize, pictureFormats, type OutputSize, type PictureFormat, type TraceSettings } from "@/lib/image/formats"
import { openPicture, type OpenedPicture } from "@/lib/image/open"
import { fileTypeLabel, type Tool } from "@/lib/tools"

const order: PictureFormat[] = ["png", "jpg", "svg", "webp", "avif", "ico", "bmp"]

const iconSets = {
  website: [16, 32, 48],
  windows: [16, 24, 32, 48, 64, 128, 256],
}

const backgrounds = [
  { value: "#ffffff", name: "White" },
  { value: "#000000", name: "Black" },
]

/** Converts the picture on screen a moment after the last change, so what you see is what you will get */
function usePreview(picture: OpenedPicture | null, settings: ConvertSettings) {
  const [state, setState] = useState<{ picture: OpenedPicture; settings: ConvertSettings; result?: Converted; problem?: string } | null>(null)
  useEffect(() => {
    if (!picture) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      convertPicture(picture, settings, controller.signal)
        .then((result) => !controller.signal.aborted && setState({ picture, settings, result }))
        .catch((error) => !controller.signal.aborted && setState({ picture, settings, problem: friendlyError(error) }))
    }, 250)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [picture, settings])
  const last = state?.picture === picture ? state : null
  return { result: last?.result, problem: last?.problem, busy: !!picture && last?.settings !== settings }
}

function ConvertEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const [shownFile, setShownFile] = useState<File | null>(null)
  const shown = shownFile && files.includes(shownFile) ? shownFile : files[0]
  const opened = useOpenPicture(shown)
  const picture = opened && "picture" in opened ? opened.picture : null

  // PNG first, unless PNG is what they already have
  const [picked, setPicked] = useState<PictureFormat | null>(null)
  const format = picked ?? (files.every((file) => fileTypeLabel(file) === "PNG") ? "jpg" : "png")
  const info = pictureFormats[format]
  const [quality, setQuality] = useState(85)
  const [size, setSize] = useState<OutputSize>({ kind: "percent", value: 100 })
  const [background, setBackground] = useState<string | null>(null)
  const [iconSet, setIconSet] = useState<keyof typeof iconSets>("website")
  const [changedTrace, setChangedTrace] = useState<Partial<TraceSettings>>({})
  const [webp] = useState(() => canSave("webp"))

  const trace = useMemo<TraceSettings>(() => {
    // many colours means a photo; the person can always pick the other style
    const style = changedTrace.style ?? (picture && picture.colours > 350 ? "photo" : "logo")
    return { ...defaultTrace, ...changedTrace, style, colours: changedTrace.colours ?? (style === "photo" ? 32 : 16) }
  }, [changedTrace, picture])
  const setTrace = (next: Partial<TraceSettings>) => setChangedTrace((current) => ({ ...current, ...next }))

  const settings = useMemo<ConvertSettings>(
    () => ({
      format,
      quality,
      // shapes have no pixels and icons have their own sizes
      size: format === "svg" || format === "ico" ? { kind: "percent", value: 100 } : size,
      background,
      trace,
      iconSizes: iconSets[iconSet],
    }),
    [format, quality, size, background, trace, iconSet]
  )
  const preview = usePreview(picture, settings)

  const pixels = (() => {
    try {
      return picture && outputSize(picture.width, picture.height, size)
    } catch {
      return null
    }
  })()
  const tooBig = !!picture && !pixels && format !== "svg" && format !== "ico"
  const allDrawings = files.every((file) => fileTypeLabel(file) === "SVG")
  const needsBackground = !info.seeThrough || !!picture?.seeThrough

  const run = () =>
    onRun({
      working: files.length === 1 ? `Making your ${info.title}` : `Converting ${files.length} pictures to ${info.title}`,
      run: (signal, onProgress) =>
        convertAll(
          files,
          async (file) => {
            // the one on screen is already done
            const ready = file === shown && !preview.busy ? preview.result : undefined
            const source = ready ? null : await openPicture(file)
            try {
              const done = ready ?? (await convertPicture(source!, settings, signal))
              const shapes = done.shapes === undefined ? "" : `, ${done.shapes} ${done.shapes === 1 ? "shape" : "shapes"} that stay sharp at any size`
              const facts = format === "svg" ? shapes.slice(2) : format === "ico" ? `Sizes ${settings.iconSizes.join(", ")} pixels` : `${done.width} × ${done.height} pixels`
              return { bytes: done.bytes, name: `${baseName(file.name)}.${format}`, type: done.type, summary: `${fileTypeLabel(file)} to ${info.title}. ${facts}.` }
            } finally {
              source?.close()
            }
          },
          {
            fileName: `Pictures (${info.title}).zip`,
            summary: (count) => `${pictureCount(count)} saved as ${info.title}, packed in one ZIP file.`,
          },
          signal,
          onProgress
        ),
    })

  return (
    <Shell
      tool={tool}
      action={
        <ActionButton ready={!tooBig && !(opened && "problem" in opened && files.length === 1)} onClick={run} hint={tooBig ? "Choose a smaller size" : "Choose another picture"}>
          {files.length > 1 ? `Convert ${files.length} to ${info.title}` : `Convert to ${info.title}`}
        </ActionButton>
      }
    >
      <Files {...props} shown={shown} onShow={setShownFile} detail={(file) => (file === shown && picture ? `${picture.width} × ${picture.height}` : null)} />
      {opened && "problem" in opened && <Notice tone="error">{opened.problem}</Notice>}

      <ChoiceCards
        name="convert-format"
        label="Convert to"
        value={format}
        onChange={setPicked}
        className="grid-cols-2 md:grid-cols-4"
        choices={order.map((id) => ({
          value: id,
          title: pictureFormats[id].title,
          text: id === "webp" && !webp ? "This browser can't save WebP" : id === "svg" && allDrawings ? "It is an SVG already" : pictureFormats[id].text,
          disabled: (id === "webp" && !webp) || (id === "svg" && allDrawings),
        }))}
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:items-start">
        <div className="order-2 space-y-5 md:order-1">
          {info.hasQuality && (
            <SliderField
              id="convert-quality"
              label="Quality"
              value={quality}
              min={10}
              max={100}
              step={1}
              display={String(quality)}
              onChange={setQuality}
              hint={quality >= 93 ? "Almost no loss, but big files." : quality >= 75 ? "Looks the same to most people." : quality >= 50 ? "Small loss in fine parts." : "Small files, with visible blocks."}
            />
          )}
          {format === "svg" && <TraceFields trace={trace} setTrace={setTrace} />}
          {format === "ico" && (
            <ChoiceCards
              name="convert-icon"
              label="What is it for?"
              value={iconSet}
              onChange={setIconSet}
              className="grid-cols-2"
              choices={[
                { value: "website", title: "Website", text: iconSets.website.join(", ") },
                { value: "windows", title: "Windows", text: "16 up to 256" },
              ]}
            />
          )}
          {format !== "svg" && format !== "ico" && (
            <div className="space-y-3">
              <QuickPicks
                label="Size"
                value={size.kind === "percent" ? size.value : null}
                onPick={(value) => setSize({ kind: "percent", value })}
                picks={[25, 50, 100, 200].map((value) => ({ value, title: value === 100 ? "Same" : `${value}%` }))}
              />
              <NumberField label="Width" unit="px" value={size.kind === "width" ? size.value : (pixels?.width ?? 0)} max={16000} onChange={(value) => setSize({ kind: "width", value })} />
              <p className="text-sm text-muted-foreground">
                {tooBig ? "That is too big for a browser." : pixels ? `The result is ${pixels.width} × ${pixels.height} pixels.` : ""}
                {files.length > 1 && size.kind === "width" && " Every picture gets this width."}
                {size.kind === "percent" && size.value > 100 && !picture?.drawing && " Bigger, but not sharper: the missing detail can't be added."}
              </p>
            </div>
          )}
          {needsBackground && (
            <ColourField
              label={info.seeThrough ? "Background" : "Colour behind see-through parts"}
              value={info.seeThrough ? background : (background ?? "#ffffff")}
              onChange={setBackground}
              colours={backgrounds}
              none={info.seeThrough ? "See-through" : undefined}
            />
          )}
        </div>

        <div className="order-1 md:sticky md:top-24 md:order-2">
          <Preview format={format} iconSizes={settings.iconSizes} before={opened && "view" in opened ? opened.view : null} original={shown} preview={preview} />
        </div>
      </div>

      {picture?.animated && <Notice>This GIF moves. Only its first picture is used.</Notice>}
      {format === "svg" && trace.style === "photo" && !picture?.drawing && <Notice>A photo as SVG looks like a painted poster. For a normal photo, PNG, JPG or WebP look better.</Notice>}
    </Shell>
  )
}

function TraceFields({ trace, setTrace }: { trace: TraceSettings; setTrace: (next: Partial<TraceSettings>) => void }) {
  const detailNames = ["Very simple", "Simple", "Normal", "Fine", "Very fine"]
  return (
    <>
      <ChoiceCards
        name="trace-style"
        label="What is the picture?"
        value={trace.style}
        onChange={(style) => setTrace({ style, colours: undefined })}
        className="grid-cols-1 min-[25rem]:grid-cols-3 md:grid-cols-1 lg:grid-cols-3"
        choices={[
          { value: "logo", title: "Logo", text: "Or a drawing" },
          { value: "photo", title: "Photo", text: "Poster look" },
          { value: "ink", title: "One colour", text: "Ink, signature" },
        ]}
      />
      <SliderField id="trace-detail" label="Detail" value={trace.detail} min={1} max={5} step={1} display={detailNames[trace.detail - 1]} onChange={(detail) => setTrace({ detail })} />
      {trace.style === "ink" ? (
        <SliderField id="trace-darkness" label="How much becomes black" value={trace.darkness} min={5} max={95} step={5} display={`${trace.darkness}%`} onChange={(darkness) => setTrace({ darkness })} />
      ) : (
        <SliderField id="trace-colours" label="Most colours" value={trace.colours} min={2} max={64} step={1} display={String(trace.colours)} onChange={(colours) => setTrace({ colours })} />
      )}
      <ChoiceCards
        name="trace-corners"
        label="Edges"
        value={trace.corners}
        onChange={(corners) => setTrace({ corners })}
        className="grid-cols-2"
        choices={[
          { value: "smooth", title: "Smooth curves" },
          { value: "sharp", title: "Straight lines" },
        ]}
      />
      {trace.style !== "ink" && (
        <ChoiceCards
          name="trace-background"
          label="Plain background"
          value={trace.clearBackground ? "clear" : "keep"}
          onChange={(value) => setTrace({ clearBackground: value === "clear" })}
          className="grid-cols-2"
          choices={[
            { value: "keep", title: "Keep it" },
            { value: "clear", title: "See-through" },
          ]}
        />
      )}
    </>
  )
}

/** Before and after, with the new file size. While a change is worked out, the last picture stays and dims. */
function Preview({
  format,
  iconSizes,
  before,
  original,
  preview,
}: {
  format: PictureFormat
  iconSizes: number[]
  before: Blob | null
  original: File
  preview: ReturnType<typeof usePreview>
}) {
  const { result, problem, busy } = preview
  const after = useMemo(() => result && new Blob([result.bytes as BlobPart], { type: result.type }), [result])
  const change = result ? Math.round((1 - result.bytes.length / original.size) * 100) : 0

  return (
    <div>
      <div className="mb-2 flex min-h-7 flex-wrap items-center justify-between gap-x-3">
        <p className="type-label">Preview</p>
        <p role="status" className="type-figures text-muted-foreground">
          {busy ? (
            "Working..."
          ) : result ? (
            <>
              {formatBytes(original.size)} to <span className="font-semibold text-foreground">{formatBytes(result.bytes.length)}</span>
              {change >= 5 && <span className="text-success"> &middot; {change}% smaller</span>}
            </>
          ) : null}
        </p>
      </div>
      {problem && !busy ? (
        <p role="alert" className="flex min-h-40 items-center justify-center gap-2.5 rounded-md bg-destructive/10 p-4 text-[0.9375rem]">
          <TriangleAlert className="size-4 shrink-0 text-destructive" aria-hidden="true" />
          {problem}
        </p>
      ) : before && after && result ? (
        <div className={cn("transition-opacity duration-[var(--dur-3)]", busy && "opacity-55")}>
          {result.type === "image/x-icon" && format === "ico" ? <IconSheet icon={after} sizes={iconSizes} /> : <ComparePictures before={before} after={after} />}
        </div>
      ) : (
        <Skeleton className="aspect-[4/3] rounded-md" role="status" aria-busy="true" aria-label="Making the preview" />
      )}
    </div>
  )
}

/** An icon at the sizes it will really be seen in */
function IconSheet({ icon, sizes }: { icon: Blob; sizes: number[] }) {
  return (
    <ul className="tm-checker flex flex-wrap items-end justify-center gap-5 rounded-xs border p-5">
      {sizes
        .filter((size) => size <= 128)
        .map((size) => (
          <li key={size} className="flex flex-col items-center gap-1.5">
            <IconAt icon={icon} size={size} />
            <span className="type-figures rounded-xs bg-card px-1 text-muted-foreground">{size}</span>
          </li>
        ))}
    </ul>
  )
}

function IconAt({ icon, size }: { icon: Blob; size: number }) {
  const ref = useObjectUrlRef<HTMLImageElement>(icon)
  // eslint-disable-next-line @next/next/no-img-element -- a temporary local picture
  return <img ref={ref} alt={`The icon at ${size} pixels`} width={size} height={size} />
}

const nextTools = ["images-to-pdf", "compress-image", "resize-image", "crop-image", "remove-background"]

export const ConvertImageWorkspace = ({ tool }: { tool: Tool }) => <EditorWorkspace tool={tool} Editor={ConvertEditor} toJob={asJob} next={nextTools} />
