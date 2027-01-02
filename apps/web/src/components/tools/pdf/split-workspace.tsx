"use client"

import { useState } from "react"
import { FileStack, Files } from "lucide-react"
import { asJob, EditorWorkspace, type EditorProps } from "@/components/tools/editor-workspace"
import { ChoiceCards } from "@/components/tools/media/media-parts"
import { PagePicker, pagePickHint, pagesText, PdfCard, usePagePick, WhenRead } from "@/components/tools/pdf/pdf-parts"
import { Shell } from "@/components/tools/server/parts"
import { ActionButton } from "@/components/tools/workspace-parts"
import { outputName } from "@/lib/download"
import { runPdfJob } from "@/lib/pdf/engine"
import { formatPageRanges } from "@/lib/pdf/page-ranges"
import type { Tool } from "@/lib/tools"

function SplitBoard({ tool, files, chooseFiles, onRun, pageCount }: EditorProps & { pageCount: number }) {
  const file = files[0]
  const pick = usePagePick(pageCount)
  const [mode, setMode] = useState<"one" | "each">("one")
  const { selection } = pick

  const run = () =>
    onRun({
      working: "Taking out your pages",
      run: async (signal, onProgress) => {
        const pages = selection.map((page) => ({ doc: 0, page, rotate: 0 }))
        if (mode === "one") {
          const bytes = await runPdfJob({ kind: "assemble", files: [file], pages }, { signal })
          return {
            bytes,
            fileName: outputName(file.name, `pages ${formatPageRanges(selection)}`),
            summary: `${pagesText(selection.length)} saved as a new PDF.`,
          }
        }
        const base = file.name.replace(/\.pdf$/i, "")
        const names = selection.map((page) => `${base} - page ${page}.pdf`)
        const bytes = await runPdfJob({ kind: "split-zip", files: [file], pages, names }, { signal, onProgress })
        return {
          bytes,
          fileName: outputName(file.name, "split", "zip"),
          type: "application/zip",
          summary: `${selection.length} separate PDFs, packed in one ZIP file.`,
        }
      },
    })

  return (
    <Shell
      tool={tool}
      action={
        <ActionButton ready={!pagePickHint(pick)} onClick={run} hint={pagePickHint(pick)}>
          {tool.actionLabel}
        </ActionButton>
      }
    >
      <PdfCard file={file} detail={pagesText(pageCount)} onReplace={chooseFiles} />
      <ChoiceCards
        name="split-mode"
        label="How to save the pages"
        value={mode}
        onChange={setMode}
        className="sm:grid-cols-2"
        choices={[
          { value: "one", icon: FileStack, title: "One new PDF", text: "The chosen pages, together in one file" },
          { value: "each", icon: Files, title: "A PDF for each page", text: "Every chosen page as its own file (ZIP)" },
        ]}
      />
      <PagePicker file={file} pick={pick} />
    </Shell>
  )
}

const SplitEditor = (props: EditorProps) => <WhenRead {...props}>{(pageCount) => <SplitBoard {...props} pageCount={pageCount} />}</WhenRead>

/** Split PDF: take out the chosen pages, as one new PDF or one PDF per page */
export const SplitWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={SplitEditor} toJob={asJob} next={["sign-pdf", "organize-pdf", "merge-pdf", "compress-pdf"]} />
)
