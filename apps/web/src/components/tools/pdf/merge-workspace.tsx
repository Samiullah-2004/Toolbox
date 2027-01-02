"use client"

import { GripVertical, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { asJob, EditorWorkspace, type EditorProps } from "@/components/tools/editor-workspace"
import { Notice } from "@/components/tools/media/media-parts"
import { PdfPageThumb } from "@/components/tools/pdf/pdf-page-thumb"
import { pagesText } from "@/components/tools/pdf/pdf-parts"
import { Shell } from "@/components/tools/server/parts"
import { SortableFiles } from "@/components/tools/sortable-files"
import { ActionButton } from "@/components/tools/workspace-parts"
import { pdfProblem, usePdfInfo } from "@/hooks/use-pdf-info"
import { outputName } from "@/lib/download"
import { runPdfJob, type PageRef } from "@/lib/pdf/engine"
import type { Tool } from "@/lib/tools"

function MergeEditor({ tool, files, setFiles, chooseFiles, onRun }: EditorProps) {
  const infoOf = usePdfInfo(files)

  const infos = files.map(infoOf)
  const totalPages = infos.reduce((sum, info) => sum + (info.status === "ready" ? info.pages : 0), 0)
  const hasProblem = infos.some((info) => info.status === "error")
  const stillReading = infos.some((info) => info.status === "loading")
  const ready = files.length >= 2 && !hasProblem && !stillReading

  const merge = () =>
    onRun({
      working: `Joining ${files.length} files`,
      run: async (signal) => {
        const pages: PageRef[] = infos.flatMap((info, doc) =>
          info.status === "ready" ? Array.from({ length: info.pages }, (_, i) => ({ doc, page: i + 1, rotate: 0 })) : []
        )
        const bytes = await runPdfJob({ kind: "assemble", files, pages }, { signal })
        return {
          bytes,
          fileName: outputName(files[0].name, "merged"),
          summary: `${files.length} files joined into one PDF with ${pagesText(pages.length)}.`,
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
          <ActionButton
            ready={ready}
            onClick={merge}
            hint={
              files.length < 2
                ? "Add at least 2 PDFs to join them"
                : stillReading
                  ? "Reading your files..."
                  : hasProblem
                    ? "Remove or replace the file with a problem"
                    : undefined
            }
          >
            {tool.actionLabel}
          </ActionButton>
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="type-label">
            {files.length} {files.length === 1 ? "file" : "files"}
            {totalPages > 0 && <span className="text-muted-foreground"> &middot; {totalPages} pages in total</span>}
          </p>
          <p className="text-sm text-muted-foreground">
            Drag <GripVertical className="inline size-3.5 align-text-bottom" aria-hidden="true" /> or use the arrows to set the order.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={chooseFiles}>
          <Plus />
          Add more
        </Button>
      </div>

      <SortableFiles
        files={files}
        setFiles={setFiles}
        thumb={(file) => <PdfPageThumb file={file} page={1} width={56} className="w-11 shrink-0 sm:w-14" />}
        detail={(file) => {
          const info = infoOf(file)
          return info.status === "ready" ? pagesText(info.pages) : "Reading..."
        }}
        problem={(file) => pdfProblem(infoOf(file))}
      />

      {files.length === 1 && <Notice>Add at least one more PDF to merge.</Notice>}
    </Shell>
  )
}

/** Merge PDF: join several PDFs into one, in the order the person arranges them */
export const MergeWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={MergeEditor} toJob={asJob} next={["sign-pdf", "organize-pdf", "split-pdf", "compress-pdf"]} />
)
