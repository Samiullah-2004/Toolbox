"use client"

// The picture tools. Each is an "editor": it shows the pictures and the choices, then hands the
// shell a job to run (see editor-workspace.tsx).

import { useState } from "react"
import { Link2, Link2Off } from "lucide-react"
import { Button } from "@/components/ui/button"
import { asJob, EditorWorkspace, type EditorProps } from "@/components/tools/editor-workspace"
import { ColourField, NumberField, QuickPicks } from "@/components/tools/fields"
import { baseName, convertAll, pictureCount, sizeText, useImageInfo } from "@/components/tools/image/picture-parts"
import { ChoiceCards, Notice } from "@/components/tools/media/media-parts"
import { Files, Shell } from "@/components/tools/server/parts"
import { ActionButton } from "@/components/tools/workspace-parts"
import { useObjectUrlRef } from "@/hooks/use-object-url-ref"
import { outputName } from "@/lib/download"
import { formatBytes } from "@/lib/format"
import { composeCutout, findSubject } from "@/lib/image/cutout"
import { extensionFor, ImageError, processImage, readImageInfo, typeOfImage, type ImageType } from "@/lib/image/image"
import type { Tool } from "@/lib/tools"

/* ---------- HEIC to JPG ---------- */

function HeicEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const [quality, setQuality] = useState(0.92)

  const run = () =>
    onRun({
      working: files.length === 1 ? "Converting your photo" : `Converting ${files.length} photos`,
      run: async (signal, onProgress) => {
        const { heicTo } = await import("heic-to/next")
        return convertAll(
          files,
          async (file) => {
            const blob = await heicTo({ blob: file, type: "image/jpeg", quality }).catch(() => {
              throw new ImageError(`"${file.name}" couldn't be read. It may be damaged, or not a real HEIC photo.`)
            })
            return { bytes: new Uint8Array(await blob.arrayBuffer()), name: `${baseName(file.name)}.jpg`, type: "image/jpeg", summary: `Saved as JPG, ${formatBytes(blob.size)}.` }
          },
          { fileName: "Photos (JPG).zip", summary: (count) => `${count} photos saved as JPG, packed in one ZIP file.` },
          signal,
          onProgress
        )
      },
    })

  return (
    <Shell
      tool={tool}
      action={
        <ActionButton ready={files.length > 0} onClick={run}>
          {tool.actionLabel}
        </ActionButton>
      }
    >
      <Files {...props} />
      <ChoiceCards
        name="heic-quality"
        label="Quality"
        value={quality}
        onChange={setQuality}
        className="sm:grid-cols-2"
        choices={[
          { value: 0.92, title: "Best quality", text: "Looks just like the original" },
          { value: 0.75, title: "Smaller files", text: "Good for uploading to forms" },
        ]}
      />
      <Notice>Your browser can&apos;t show HEIC photos, so there is no preview yet. You will see them once they are JPG.</Notice>
    </Shell>
  )
}

/* ---------- Compress Image ---------- */

const sizeTargets = [
  { value: 20, title: "20 KB", text: "Tiny, for strict forms" },
  { value: 50, title: "50 KB", text: "Signatures and small photos" },
  { value: 100, title: "100 KB", text: "Most online forms" },
  { value: 200, title: "200 KB", text: "Clear photos" },
  { value: 500, title: "500 KB", text: "Good for sharing" },
]

function CompressEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const infoOf = useImageInfo(files)
  const [targetKB, setTargetKB] = useState(100)
  const [format, setFormat] = useState<ImageType>("image/jpeg")
  const alreadySmall = files.length > 0 && files.every((file) => file.size <= targetKB * 1024)
  const someSmall = files.some((file) => file.size <= targetKB * 1024)

  const run = () =>
    onRun({
      working: files.length === 1 ? `Shrinking to ${targetKB} KB` : `Shrinking ${files.length} pictures`,
      run: async (signal, onProgress) => {
        let [missed, before] = [0, 0]
        const result = await convertAll(
          files,
          async (file) => {
            // a picture that already fits is kept as it is: shrinking it again only loses quality
            if (file.size <= targetKB * 1024) {
              await readImageInfo(file) // stops here if it isn't really a picture
              before += file.size
              return { bytes: new Uint8Array(await file.arrayBuffer()), name: file.name, type: typeOfImage(file), summary: "Your picture was small enough already." }
            }
            const done = await processImage(file, { type: format, targetBytes: targetKB * 1024 }, signal)
            before += file.size
            if (!done.fits) missed++
            return {
              bytes: done.bytes,
              name: outputName(file.name, `${targetKB} KB`, extensionFor[format]),
              type: format,
              summary: `Your picture: ${formatBytes(file.size)} became ${formatBytes(done.bytes.length)}.`,
            }
          },
          {
            fileName: `Pictures (under ${targetKB} KB).zip`,
            summary: (count, after) => `${pictureCount(count)}: ${formatBytes(before)} became ${formatBytes(after)}.`,
          },
          signal,
          onProgress
        )
        const note = missed
          ? ` ${missed === 1 ? "One picture" : `${missed} pictures`} couldn't get under ${targetKB} KB, so ${missed === 1 ? "it is" : "they are"} as small as possible.`
          : ""
        return { ...result, summary: result.summary + note }
      },
    })

  return (
    <Shell
      tool={tool}
      action={
        <ActionButton
          ready={!alreadySmall}
          onClick={run}
          hint={alreadySmall ? `Already under ${targetKB} KB` : undefined}
        >
          {tool.actionLabel}
        </ActionButton>
      }
    >
      <Files {...props} detail={(file) => [sizeText(infoOf(file)), file.size <= targetKB * 1024 && "already small enough"].filter(Boolean).join(" · ") || null} />
      <ChoiceCards name="compress-target" label="Make each picture smaller than" value={targetKB} onChange={setTargetKB} className="grid-cols-2 sm:grid-cols-5" choices={sizeTargets} />
      <NumberField label="Or type your own limit" unit="KB" value={targetKB} min={5} max={50000} onChange={setTargetKB} className="max-w-xs" />
      <ChoiceCards
        name="compress-format"
        label="Save as"
        value={format}
        onChange={setFormat}
        className="sm:grid-cols-2"
        choices={[
          { value: "image/jpeg", title: "JPG", text: "Works on every website and form" },
          { value: "image/webp", title: "WebP", text: "Smaller, keeps see-through parts" },
        ]}
      />
      {alreadySmall ? (
        <Notice tone="warning">{files.length === 1 ? "This picture is" : "These pictures are"} already under {targetKB} KB. Choose a smaller limit.</Notice>
      ) : someSmall ? (
        <Notice>Pictures that are already small enough are kept exactly as they are.</Notice>
      ) : (
        <Notice>We find the best quality that fits, and make the picture a little smaller only when it has to be. Hidden photo details like your location are removed.</Notice>
      )}
    </Shell>
  )
}

/* ---------- Resize Image ---------- */

type ResizeMode = "fit" | "cover" | "exact"

const sizePresets = [
  { label: "WhatsApp DP", width: 500, height: 500, mode: "cover" as const },
  { label: "Instagram post", width: 1080, height: 1080, mode: "cover" as const },
  { label: "Facebook cover", width: 851, height: 315, mode: "cover" as const },
  { label: "HD (1920 wide)", width: 1920, height: 1920, mode: "fit" as const },
  { label: "Email (1024 wide)", width: 1024, height: 1024, mode: "fit" as const },
]

const shares = [25, 50, 75]
const part = (length: number, percent: number) => Math.max(1, Math.round((length * percent) / 100))

function ResizeEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const infoOf = useImageInfo(files)
  const first = infoOf(files[0])
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const [linked, setLinked] = useState(true)
  const [mode, setMode] = useState<ResizeMode>("fit")
  // start from the first picture's own size, halved
  const original = first === "error" ? null : first
  const width = size?.width ?? (original ? part(original.width, 50) : 0)
  const height = size?.height ?? (original ? part(original.height, 50) : 0)
  const ratio = original ? original.width / original.height : 1

  const setWidth = (value: number) => setSize({ width: value, height: linked ? Math.max(1, Math.round(value / ratio)) : height })
  const setHeight = (value: number) => setSize({ width: linked ? Math.max(1, Math.round(value * ratio)) : width, height: value })

  const run = () =>
    onRun({
      working: files.length === 1 ? "Resizing your picture" : `Resizing ${files.length} pictures`,
      run: (signal, onProgress) =>
        convertAll(
          files,
          async (file) => {
            const type = typeOfImage(file)
            const result = await processImage(file, { type, quality: 0.92, resize: { width, height, mode, enlarge: mode !== "fit" } }, signal)
            return {
              bytes: result.bytes,
              name: `${baseName(file.name)} (${result.width}x${result.height}).${extensionFor[type]}`,
              type,
              summary: `Now ${result.width} × ${result.height} pixels, ${formatBytes(result.bytes.length)}.`,
            }
          },
          { fileName: "Pictures (resized).zip", summary: (count) => `${pictureCount(count)} resized, packed in one ZIP file.` },
          signal,
          onProgress
        ),
    })

  const modeText: Record<ResizeMode, string> = {
    fit: "Each picture keeps its shape and fits inside this size. Smaller pictures are left as they are, never blown up.",
    cover: "Every picture is exactly this size. Edges that don't fit are cut off evenly.",
    exact: "Every picture is exactly this size, even if that stretches it.",
  }

  return (
    <Shell
      tool={tool}
      action={
        <ActionButton ready={files.length > 0 && width > 0 && height > 0} onClick={run}>
          {tool.actionLabel}
        </ActionButton>
      }
    >
      <Files {...props} detail={(file) => sizeText(infoOf(file))} />
      <QuickPicks
        label="Quick sizes"
        value={sizePresets.find((preset) => width === preset.width && height === preset.height && mode === preset.mode)?.label ?? null}
        onPick={(label) => {
          const preset = sizePresets.find((p) => p.label === label)!
          setSize({ width: preset.width, height: preset.height })
          setMode(preset.mode)
          setLinked(preset.mode === "fit")
        }}
        picks={sizePresets.map((preset) => ({ value: preset.label, title: preset.label, detail: `${preset.width} × ${preset.height}` }))}
      />
      {original && (
        <QuickPicks
          label="Or a part of its own size"
          value={mode === "fit" ? (shares.find((share) => width === part(original.width, share) && height === part(original.height, share)) ?? null) : null}
          onPick={(share) => {
            setSize({ width: part(original.width, share), height: part(original.height, share) })
            setMode("fit")
            setLinked(true)
          }}
          picks={shares.map((share) => ({ value: share, title: `${share}%` }))}
        />
      )}
      <div className="flex items-end gap-2">
        <NumberField label="Width" unit="px" value={width} onChange={setWidth} />
        <Button
          variant="outline"
          size="icon"
          className="shrink-0"
          aria-pressed={linked}
          aria-label={linked ? "Width and height are linked. Unlink them" : "Width and height are separate. Link them"}
          title={linked ? "Keeping the shape" : "Not keeping the shape"}
          onClick={() => setLinked((on) => !on)}
        >
          {linked ? <Link2 /> : <Link2Off />}
        </Button>
        <NumberField label="Height" unit="px" value={height} onChange={setHeight} />
      </div>
      <ChoiceCards
        name="resize-mode"
        label="How to fit"
        value={mode}
        onChange={setMode}
        className="sm:grid-cols-3"
        choices={[
          { value: "fit", title: "Fit inside", text: "Keeps the shape" },
          { value: "cover", title: "Fill and crop", text: "Exact size, edges cut" },
          { value: "exact", title: "Stretch", text: "Exact size, may squash" },
        ]}
      />
      <Notice>{modeText[mode]}</Notice>
    </Shell>
  )
}

/* ---------- Remove Background ---------- */

const backgrounds = [
  { value: "#ffffff", name: "White" },
  { value: "#1e2433", name: "Dark" },
  { value: "#dce9f5", name: "Light blue" },
  { value: "#e7e7e7", name: "Light grey" },
]

function RemoveBackgroundEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const [background, setBackground] = useState<string | null>(null)
  const previewRef = useObjectUrlRef<HTMLImageElement>(file)

  const run = () =>
    onRun({
      working: "Finding the subject",
      run: async (signal, onProgress) => {
        const mask = await findSubject(file, signal, (progress) =>
          // the first time, most of the wait is the model download
          onProgress(progress.stage === "download" ? (progress.loaded / Math.max(progress.total, 1)) * 0.85 : 0.9)
        )
        const canvas = await composeCutout(file, mask, background)
        const type = background ? "image/jpeg" : "image/png"
        const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new ImageError("The picture couldn't be saved."))), type, 0.92))
        return {
          bytes: new Uint8Array(await blob.arrayBuffer()),
          fileName: outputName(file.name, "no background", background ? "jpg" : "png"),
          type,
          summary: background ? "The background is replaced with your colour." : "The background is removed. The PNG is see-through around the subject.",
        }
      },
    })

  return (
    <Shell
      tool={tool}
      action={
        <ActionButton ready onClick={run}>
          {tool.actionLabel}
        </ActionButton>
      }
    >
      <Files {...props} />
      {/* the colour shows around the photo, so a pick can be judged before the work starts */}
      <div className="tm-checker rounded-md border p-4 transition-colors duration-[var(--dur-3)]" style={background ? { background } : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a local photo preview */}
        <img ref={previewRef} alt="Your photo" className="mx-auto max-h-72 max-w-full object-contain" />
      </div>
      <ColourField label="New background" value={background} onChange={setBackground} colours={backgrounds} none="See-through" />
      <Notice>
        A small AI model finds the subject, right here on your device. The first time, it downloads once (about 42 MB), so use Wi-Fi
        if you can. After that it is quick.
      </Notice>
    </Shell>
  )
}

/* ---------- Exports, one per tool page ---------- */

export const HeicToJpgWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={HeicEditor} toJob={asJob} next={["crop-image", "images-to-pdf", "remove-background", "passport-photo", "compress-image"]} />
)
export const CompressImageWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={CompressEditor} toJob={asJob} next={["images-to-pdf", "resize-image", "crop-image", "convert-image"]} />
)
export const ResizeImageWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={ResizeEditor} toJob={asJob} next={["compress-image", "crop-image", "convert-image", "images-to-pdf"]} />
)
export const RemoveBackgroundWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={RemoveBackgroundEditor} toJob={asJob} next={["crop-image", "passport-photo", "convert-image", "compress-image"]} />
)
