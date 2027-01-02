"use client"

import { useState } from "react"
import { GripVertical, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { asJob, EditorWorkspace, type EditorProps } from "@/components/tools/editor-workspace"
import { QuickPicks } from "@/components/tools/fields"
import { baseName, pictureCount, sizeText, useImageInfo, useOpenPicture } from "@/components/tools/image/picture-parts"
import { ChoiceCards, Notice } from "@/components/tools/media/media-parts"
import { PageStepper } from "@/components/tools/page-stepper"
import { pagesText } from "@/components/tools/pdf/pdf-parts"
import { Shell } from "@/components/tools/server/parts"
import { SortableFiles } from "@/components/tools/sortable-files"
import { Skeleton } from "@/components/tools/tool-skeleton"
import { ActionButton } from "@/components/tools/workspace-parts"
import { FileThumb } from "@/components/upload/file-thumb"
import { useObjectUrlRef } from "@/hooks/use-object-url-ref"
import { imagesToPdf, layOut, type PageDirection, type PageMargin, type PageSettings, type PageSize } from "@/lib/pdf/from-images"
import { detectKind, type Tool } from "@/lib/tools"

function ImagesToPdfEditor({ tool, files, setFiles, chooseFiles, onRun }: EditorProps) {
  const infoOf = useImageInfo(files)
  const [size, setSize] = useState<PageSize>("a4")
  const [direction, setDirection] = useState<PageDirection>("auto")
  const [margin, setMargin] = useState<PageMargin>("small")
  const [quality, setQuality] = useState<PageSettings["quality"]>("best")
  const [page, setPage] = useState(1)
  const shownPage = Math.min(page, files.length)

  const run = () =>
    onRun({
      working: files.length === 1 ? "Making your PDF" : `Putting ${files.length} pictures in a PDF`,
      run: async (signal, onProgress) => {
        const { bytes, pages, skipped } = await imagesToPdf(files, { size, direction, margin, quality }, signal, onProgress)
        const note = skipped.length ? ` Skipped, because ${skipped.length === 1 ? "it" : "they"} couldn't be opened: ${skipped.join(", ")}.` : ""
        return {
          bytes,
          fileName: `${files.length === 1 ? baseName(files[0].name) : "Pictures"}.pdf`,
          summary: `${pictureCount(pages)} in one PDF with ${pagesText(pages)}.${note}`,
        }
      },
    })

  return (
    <Shell
      tool={tool}
      action={
        <>
          <Button variant="ghost" size="lg" onClick={() => setFiles([])}>
            Clear
          </Button>
          <ActionButton ready onClick={run}>
            {tool.actionLabel}
          </ActionButton>
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="type-label">{pictureCount(files.length)}</p>
          {files.length > 1 && (
            <p className="text-sm text-muted-foreground">
              Drag <GripVertical className="inline size-3.5 align-text-bottom" aria-hidden="true" /> or use the arrows to set the order.
            </p>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={chooseFiles}>
          <Plus />
          Add more
        </Button>
      </div>
      <SortableFiles
        files={files}
        setFiles={setFiles}
        thumb={(file) => <FileThumb file={file} className="size-11 sm:size-14" />}
        detail={(file) => {
          const info = infoOf(file)
          return info === "error" ? null : sizeText(info)
        }}
        // a browser can't always show a HEIC photo by itself, but it can still go in the PDF
        problem={(file) => (infoOf(file) === "error" && detectKind(file) !== "heic" ? "This picture can't be opened. It will be left out." : null)}
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:items-start">
        <div className="order-2 space-y-5 md:order-1">
          <ChoiceCards
            name="page-size"
            label="Page size"
            value={size}
            onChange={setSize}
            className="grid-cols-1 min-[25rem]:grid-cols-3"
            choices={[
              { value: "a4", title: "A4", text: "For printing" },
              { value: "letter", title: "Letter", text: "US paper" },
              { value: "picture", title: "Same as picture", text: "No empty space" },
            ]}
          />
          {size !== "picture" && (
            <QuickPicks
              label="Direction"
              value={direction}
              onPick={setDirection}
              picks={[
                { value: "auto", title: "Fit each picture" },
                { value: "portrait", title: "Upright" },
                { value: "landscape", title: "Sideways" },
              ]}
            />
          )}
          <QuickPicks
            label="Margin"
            value={margin}
            onPick={setMargin}
            picks={[
              { value: "none", title: "None" },
              { value: "small", title: "Small" },
              { value: "wide", title: "Wide" },
            ]}
          />
          <ChoiceCards
            name="pdf-quality"
            label="Quality"
            value={quality}
            onChange={setQuality}
            className="grid-cols-1 min-[25rem]:grid-cols-2"
            choices={[
              { value: "best", title: "Best", text: "Every detail stays" },
              { value: "small", title: "Smaller file", text: "Easy to send, clear to read" },
            ]}
          />
        </div>
        <div className="order-1 space-y-3 md:sticky md:top-24 md:order-2">
          <PagePreview file={files[shownPage - 1]} settings={{ size, direction, margin }} />
          {files.length > 1 && <PageStepper page={shownPage} count={files.length} onPage={setPage} />}
        </div>
      </div>
    </Shell>
  )
}

function LocalPicture({ picture, ...props }: { picture: Blob; alt: string } & Omit<React.ComponentProps<"img">, "ref" | "src">) {
  const ref = useObjectUrlRef<HTMLImageElement>(picture)
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- a local picture; alt is a required prop
  return <img ref={ref} {...props} />
}

/** The page as it will be, with the picture in its place */
function PagePreview({ file, settings }: { file: File; settings: Omit<PageSettings, "quality"> }) {
  const opened = useOpenPicture(file)
  const view = opened && "view" in opened ? opened : null
  if (opened && "problem" in opened) return <Notice tone="error">{opened.problem}</Notice>
  const place = view && layOut(view.picture, settings)
  return (
    <div className="flex h-72 items-center justify-center rounded-md bg-muted p-5 md:h-96">
      {place ? (
        <div
          className="relative max-h-full max-w-full bg-white shadow-print transition-[aspect-ratio] duration-[var(--dur-3)]"
          style={{ aspectRatio: `${place.page.width} / ${place.page.height}`, [place.page.width > place.page.height ? "width" : "height"]: "100%" }}
        >
          <LocalPicture
            picture={view.view}
            alt={`${file.name} on its page`}
            className="absolute"
            style={{
              left: `${(place.picture.x / place.page.width) * 100}%`,
              top: `${(place.picture.y / place.page.height) * 100}%`,
              width: `${(place.picture.width / place.page.width) * 100}%`,
              height: `${(place.picture.height / place.page.height) * 100}%`,
            }}
          />
        </div>
      ) : (
        <Skeleton className="h-full w-64 rounded-sm" role="status" aria-busy="true" aria-label="Opening the picture" />
      )}
    </div>
  )
}

export const ImagesToPdfWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={ImagesToPdfEditor} toJob={asJob} next={["watermark-pdf", "sign-pdf", "merge-pdf", "organize-pdf", "compress-pdf"]} />
)
