"use client"

// Pieces the PDF tools share: the chosen file, waiting for it to be read, and picking pages.

import { useState } from "react"
import { Check, RefreshCw } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { TextField } from "@/components/tools/fields"
import { Notice } from "@/components/tools/media/media-parts"
import { PdfPageThumb } from "@/components/tools/pdf/pdf-page-thumb"
import { Skeleton } from "@/components/tools/tool-skeleton"
import { pdfProblem, usePdfInfo } from "@/hooks/use-pdf-info"
import { formatBytes } from "@/lib/format"
import { formatPageRanges, parsePageRanges } from "@/lib/pdf/page-ranges"

export const pagesText = (count: number) => `${count} ${count === 1 ? "page" : "pages"}`

/** The chosen PDF as a small print: its first page, name and facts, and a way to pick another */
export function PdfCard({ file, detail, onReplace }: { file: File; detail: string; onReplace: () => void }) {
  return (
    <div className="flex min-h-[72px] items-center gap-3 rounded-md border bg-card p-2 pr-2.5">
      <PdfPageThumb file={file} page={1} width={56} className="w-12 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="type-label truncate">{file.name}</p>
        <p className="type-figures text-muted-foreground">
          {detail} &middot; {formatBytes(file.size)}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onReplace} className="max-sm:w-11 max-sm:px-0">
        <RefreshCw />
        <span className="max-sm:sr-only">Replace</span>
      </Button>
    </div>
  )
}

/** Shows `children` once the PDF is read and its page count is known; until then a placeholder, or what is wrong */
export function WhenRead({ files, chooseFiles, children }: { files: File[]; chooseFiles: () => void; children: (pageCount: number) => React.ReactNode }) {
  const infoOf = usePdfInfo(files)
  const info = infoOf(files[0])
  if (info.status === "ready") return children(info.pages)
  return (
    <div className="space-y-4 p-4 sm:p-6">
      {info.status === "error" ? (
        <>
          <Notice tone="error">{pdfProblem(info)}</Notice>
          <Button variant="outline" onClick={chooseFiles}>
            <RefreshCw />
            Choose another PDF
          </Button>
        </>
      ) : (
        <Skeleton className="h-80 rounded-md" role="status" aria-busy="true" aria-label="Reading the PDF" />
      )}
    </div>
  )
}

/** Which pages are chosen: by pressing them, or by typing ranges like "1-3, 5" */
export function usePagePick(pageCount: number) {
  const all = Array.from({ length: pageCount }, (_, i) => i + 1)
  // null = every page (the default until the person picks)
  const [picked, setPicked] = useState<number[] | null>(null)
  // what the person typed; null = show the current selection
  const [typed, setTyped] = useState<string | null>(null)
  const selection = picked ?? all
  return {
    all,
    selection,
    text: typed ?? formatPageRanges(selection),
    valid: typed === null || parsePageRanges(typed, pageCount) !== null,
    pick: (pages: number[] | null) => {
      setPicked(pages)
      setTyped(null)
    },
    type: (value: string) => {
      setTyped(value)
      const parsed = parsePageRanges(value, pageCount)
      if (parsed) setPicked(parsed)
    },
    /** tidy what was typed ("3,1-2" becomes "1-3"), unless it has a mistake to fix */
    settle: () => parsePageRanges(typed ?? "", pageCount) && setTyped(null),
  }
}

export type PagePick = ReturnType<typeof usePagePick>

/** Why the main button can't be pressed yet, or undefined */
export const pagePickHint = (pick: PagePick) => (!pick.valid ? "Fix the page numbers you typed" : pick.selection.length === 0 ? "Choose at least one page" : undefined)

/** The range box, All and None, and every page as a small picture to press */
export function PagePicker({ file, pick }: { file: File; pick: PagePick }) {
  const { all, selection, valid } = pick
  const toggle = (page: number) =>
    pick.pick(selection.includes(page) ? selection.filter((p) => p !== page) : [...selection, page].sort((a, b) => a - b))

  return (
    <>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <TextField
          label="Pages"
          value={pick.text}
          onChange={pick.type}
          onBlur={pick.settle}
          placeholder="For example 1-3, 5"
          invalid={!valid}
          hint={valid ? `${selection.length} of ${pagesText(all.length)} chosen. Press pages below, or type ranges like 1-3, 5.` : `Use page numbers from 1 to ${all.length}, like 1-3, 5.`}
          className="flex-1"
        />
        <div className="flex gap-2 sm:mt-7">
          <Button variant="outline" onClick={() => pick.pick(null)}>
            All pages
          </Button>
          <Button variant="outline" onClick={() => pick.pick([])}>
            None
          </Button>
        </div>
      </div>

      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
        {all.map((page) => {
          const on = selection.includes(page)
          return (
            <li key={page}>
              <button
                type="button"
                aria-pressed={on}
                aria-label={`Page ${page}`}
                onClick={() => toggle(page)}
                className={cn(
                  "group relative w-full rounded-md border-2 p-1.5 pb-1 transition-[border-color,background-color,scale] duration-[var(--dur-2)] motion-safe:active:scale-[0.98]",
                  on ? "border-foreground bg-hover" : "border-transparent hover:border-input"
                )}
              >
                <PdfPageThumb file={file} page={page} width={130} frame={1.35} className={cn("w-full transition-opacity duration-[var(--dur-2)]", !on && "opacity-55 group-hover:opacity-100")} />
                <span className="type-figures mt-1 block text-center">{page}</span>
                {/* the badge fills and the tick grows in (CSS, so a hundred pages chosen at
                    once stay cheap; calm mode: they fade in) */}
                <span
                  className={cn(
                    "absolute top-1 right-1 flex size-6 items-center justify-center rounded-xs border-2 transition-[scale,background-color,border-color,color] duration-[var(--dur-3)] ease-[var(--ease-enter)]",
                    on ? "scale-100 border-primary bg-primary text-primary-foreground" : "scale-90 border-muted-foreground bg-background"
                  )}
                  aria-hidden="true"
                >
                  {on && <Check className="tm-check-pop size-3.5" strokeWidth={3} />}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
