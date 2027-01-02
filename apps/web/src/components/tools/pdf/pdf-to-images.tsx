"use client"

import { useEffect, useState } from "react"
import { asJob, EditorWorkspace, type EditorProps } from "@/components/tools/editor-workspace"
import { ChoiceCards } from "@/components/tools/media/media-parts"
import { PagePicker, pagePickHint, pagesText, PdfCard, usePagePick, WhenRead } from "@/components/tools/pdf/pdf-parts"
import { Shell } from "@/components/tools/server/parts"
import { ActionButton } from "@/components/tools/workspace-parts"
import { outputName } from "@/lib/download"
import { canSave } from "@/lib/image/convert"
import { zipFiles } from "@/lib/image/image"
import { openPdf } from "@/lib/pdf/pdfjs"
import { pagePixels, pdfToImages } from "@/lib/pdf/to-images"
import type { Tool } from "@/lib/tools"

const formats = {
  jpg: { type: "image/jpeg", title: "JPG", text: "Small, opens everywhere" },
  png: { type: "image/png", title: "PNG", text: "Sharpest text, bigger" },
  webp: { type: "image/webp", title: "WebP", text: "Smallest, for websites" },
} as const

const sharpness = { screen: 110, clear: 200, print: 300 }

/** The size of a page in points, for showing how many pixels each choice gives */
function usePageSize(file: File, page: number) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  useEffect(() => {
    let current = true
    openPdf(file)
      .then((pdf) => pdf.getPage(page))
      .then((found) => {
        const { width, height } = found.getViewport({ scale: 1 })
        if (current) setSize({ width, height })
      })
      // the thumbnails already say when a page can't be shown
      .catch(() => {})
    return () => {
      current = false
    }
  }, [file, page])
  return size
}

function PdfToImagesBoard({ tool, files, chooseFiles, onRun, pageCount }: EditorProps & { pageCount: number }) {
  const file = files[0]
  const pick = usePagePick(pageCount)
  const { selection } = pick
  const [format, setFormat] = useState<keyof typeof formats>("jpg")
  const [sharp, setSharp] = useState<keyof typeof sharpness>("clear")
  const [webp] = useState(() => canSave("webp"))
  const size = usePageSize(file, selection[0] ?? 1)
  const pixels = (choice: keyof typeof sharpness) => {
    if (!size) return "…"
    const { width, height } = pagePixels(size, sharpness[choice])
    return `${width} × ${height}`
  }

  const run = () =>
    onRun({
      working: selection.length === 1 ? `Making a picture of page ${selection[0]}` : `Making ${selection.length} pictures`,
      run: async (signal, onProgress) => {
        const { type, title } = formats[format]
        const images = await pdfToImages(file, selection, { type, dpi: sharpness[sharp] }, signal, onProgress)
        if (images.length === 1) {
          const [{ bytes, name, width, height }] = images
          return { bytes, fileName: name, type, summary: `Page ${selection[0]} as a ${title} picture, ${width} × ${height} pixels.` }
        }
        return {
          bytes: await zipFiles(images),
          fileName: outputName(file.name, title, "zip"),
          type: "application/zip",
          summary: `${pagesText(images.length)} as ${title} pictures, packed in one ZIP file.`,
        }
      },
    })

  return (
    <Shell
      tool={tool}
      action={
        <ActionButton ready={!pagePickHint(pick)} onClick={run} hint={pagePickHint(pick)}>
          {selection.length > 1 ? `Make ${selection.length} pictures` : "Make picture"}
        </ActionButton>
      }
    >
      <PdfCard file={file} detail={pagesText(pageCount)} onReplace={chooseFiles} />
      <ChoiceCards
        name="page-format"
        label="Save as"
        value={format}
        onChange={setFormat}
        className="grid-cols-1 min-[25rem]:grid-cols-3"
        choices={(["jpg", "png", "webp"] as const).map((value) => ({
          value,
          title: formats[value].title,
          text: value === "webp" && !webp ? "This browser can't save WebP" : formats[value].text,
          disabled: value === "webp" && !webp,
        }))}
      />
      <ChoiceCards
        name="page-sharpness"
        label="How sharp"
        value={sharp}
        onChange={setSharp}
        className="grid-cols-1 min-[25rem]:grid-cols-3"
        choices={[
          { value: "screen", title: "For chat", text: pixels("screen") },
          { value: "clear", title: "Clear", text: pixels("clear") },
          { value: "print", title: "For print", text: pixels("print") },
        ]}
      />
      {pageCount > 1 && <PagePicker file={file} pick={pick} />}
    </Shell>
  )
}

const PdfToImagesEditor = (props: EditorProps) => <WhenRead {...props}>{(pageCount) => <PdfToImagesBoard {...props} pageCount={pageCount} />}</WhenRead>

export const PdfToImagesWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={PdfToImagesEditor} toJob={asJob} next={["crop-image", "compress-image", "ocr", "convert-image"]} />
)
