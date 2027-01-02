"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { cn } from "cn"
import { asJob, EditorWorkspace, type EditorProps } from "@/components/tools/editor-workspace"
import { ColourField, NumberField, QuickPicks, TextField, ToggleField } from "@/components/tools/fields"
import { Notice, SliderField } from "@/components/tools/media/media-parts"
import { PageStepper } from "@/components/tools/page-stepper"
import { pagePickHint, pagesText, PdfCard, usePagePick, WhenRead } from "@/components/tools/pdf/pdf-parts"
import { Shell } from "@/components/tools/server/parts"
import { Skeleton } from "@/components/tools/tool-skeleton"
import { ActionButton } from "@/components/tools/workspace-parts"
import { outputName } from "@/lib/download"
import { isRenderCancelled, openPdf, renderPage } from "@/lib/pdf/pdfjs"
import { drawMarks, isSpot, marksFor, measureOnScreen, numberStyles, stampPdf, suitableSize, type NumberSettings, type Spot, type StampSettings, type WordsSettings } from "@/lib/pdf/stamp"
import type { Tool } from "@/lib/tools"

const spots: { value: Spot; title: string }[] = [
  { value: "top-left", title: "Top left" },
  { value: "top", title: "Top" },
  { value: "top-right", title: "Top right" },
  { value: "bottom-left", title: "Bottom left" },
  { value: "bottom", title: "Bottom" },
  { value: "bottom-right", title: "Bottom right" },
]

const colours = [
  { value: "#6b6b6b", name: "Grey" },
  { value: "#111111", name: "Black" },
  { value: "#c02626", name: "Red" },
  { value: "#1f4fb8", name: "Blue" },
]

/** What suits each kind of place, used until the person changes it */
const looks = {
  across: { strength: 20, angle: 45 },
  tile: { strength: 15, angle: 30 },
  spot: { strength: 100, angle: 0 },
}

function WatermarkBoard({ tool, files, chooseFiles, onRun, pageCount }: EditorProps & { pageCount: number }) {
  const file = files[0]
  const pick = usePagePick(pageCount)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState({ width: 595, height: 842 })

  const [withWords, setWithWords] = useState(true)
  const [text, setText] = useState("")
  const [place, setPlace] = useState<WordsSettings["place"]>("across")
  const [look, setLook] = useState<{ size?: number; strength?: number; angle?: number }>({})
  const [colour, setColour] = useState("#6b6b6b")

  const [withNumbers, setWithNumbers] = useState(false)
  const [numbers, setNumbers] = useState<NumberSettings>({ spot: "bottom", style: "plain", start: 1, skipCover: false, size: 11, colour: "#111111" })

  const usual = looks[isSpot(place) ? "spot" : place]
  const strength = look.strength ?? usual.strength
  const angle = look.angle ?? usual.angle
  const size = look.size ?? Math.round(suitableSize(pageSize, { text: text.trim() || "Your words", place, angle }, measureOnScreen))

  const settings = useMemo<StampSettings>(
    () => ({
      words: withWords ? { text, place, size: look.size ?? null, colour, strength: strength / 100, angle } : null,
      numbers: withNumbers ? numbers : null,
      pages: pick.selection,
    }),
    [withWords, text, place, look.size, colour, strength, angle, withNumbers, numbers, pick.selection]
  )
  const hasWords = withWords && text.trim() !== ""
  const hint = pagePickHint(pick) ?? (!hasWords && !withNumbers ? (withWords ? "Type the words first, or turn on page numbers" : "Turn on words or page numbers") : undefined)

  const run = () =>
    onRun({
      working: hasWords ? "Writing on your pages" : "Numbering your pages",
      run: async (signal, onProgress) => ({
        bytes: await stampPdf(file, settings, signal, onProgress),
        fileName: outputName(file.name, hasWords ? "watermarked" : "numbered"),
        summary: `${[hasWords && `"${text.trim()}"`, withNumbers && "page numbers"].filter(Boolean).join(" and ")} added to ${pagesText(settings.pages.length)}.`.replace(/^p/, "P"),
      }),
    })

  return (
    <Shell
      tool={tool}
      action={
        <ActionButton ready={!hint} onClick={run} hint={hint}>
          {tool.actionLabel}
        </ActionButton>
      }
    >
      <PdfCard file={file} detail={pagesText(pageCount)} onReplace={chooseFiles} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start">
        <div className="order-2 space-y-5 md:order-1">
          <ToggleField label="Words on the page" hint="Your name, roll number, or a word like DRAFT" checked={withWords} onChange={setWithWords} />
          {withWords && (
            <>
              <TextField label="Words" value={text} onChange={setText} maxLength={80} placeholder="For example DRAFT" />
              <QuickPicks
                label="Where"
                value={place}
                onPick={(next) => {
                  setPlace(next)
                  setLook({}) // each place has a size and strength that suit it
                }}
                picks={[{ value: "across", title: "Across the middle" }, { value: "tile", title: "All over" }, ...spots]}
              />
              <SliderField
                id="words-size"
                label="Size"
                value={Math.min(160, size)}
                min={6}
                max={160}
                step={1}
                display={`${size} pt`}
                onChange={(value) => setLook({ ...look, size: value })}
              />
              <SliderField
                id="words-strength"
                label="Strength"
                value={strength}
                min={5}
                max={100}
                step={5}
                display={`${strength}%`}
                onChange={(value) => setLook({ ...look, strength: value })}
                hint={!isSpot(place) && strength > 50 ? "This strong, it can hide the page's own text." : undefined}
              />
              {!isSpot(place) && (
                <SliderField id="words-angle" label="Slant" value={angle} min={-90} max={90} step={5} display={`${angle}°`} onChange={(value) => setLook({ ...look, angle: value })} />
              )}
              <ColourField label="Colour" value={colour} onChange={(value) => value && setColour(value)} colours={colours} />
            </>
          )}

          <ToggleField label="Page numbers" hint="A number on every page" checked={withNumbers} onChange={setWithNumbers} />
          {withNumbers && (
            <>
              <QuickPicks label="Where the number goes" value={numbers.spot} onPick={(spot) => setNumbers({ ...numbers, spot })} picks={spots} />
              <QuickPicks
                label="How it looks"
                value={numbers.style}
                onPick={(style) => setNumbers({ ...numbers, style })}
                picks={(Object.keys(numberStyles) as NumberSettings["style"][]).map((value) => ({ value, title: numberStyles[value](1, 9) }))}
              />
              <div className="flex gap-2">
                <NumberField label="Start at" value={numbers.start} min={1} max={9999} onChange={(start) => setNumbers({ ...numbers, start })} />
                <NumberField label="Size" unit="pt" value={numbers.size} min={6} max={40} onChange={(next) => setNumbers({ ...numbers, size: next })} />
              </div>
              {pick.selection.length > 1 && (
                <ToggleField
                  label="No number on the cover"
                  hint={`The page after it gets number ${numbers.start}`}
                  checked={numbers.skipCover}
                  onChange={(skipCover) => setNumbers({ ...numbers, skipCover })}
                />
              )}
            </>
          )}

          {pageCount > 1 && (
            <TextField
              label="Pages"
              value={pick.text}
              onChange={pick.type}
              onBlur={pick.settle}
              invalid={!pick.valid}
              hint={pick.valid ? `${pick.selection.length} of ${pagesText(pageCount)}. Type ranges like 2-5, 8 for only some.` : `Use page numbers from 1 to ${pageCount}, like 2-5, 8.`}
            />
          )}
        </div>

        {/* first on a phone, so every change can be seen */}
        <div className="order-1 space-y-3 md:sticky md:top-24 md:order-2">
          <MarkedPage file={file} page={page} settings={settings} onSize={setPageSize} />
          {pageCount > 1 && <PageStepper page={page} count={pageCount} onPage={setPage} />}
          {!pick.selection.includes(page) && <Notice>Nothing is added to this page.</Notice>}
        </div>
      </div>
    </Shell>
  )
}

/** The page with everything that will be written on it */
function MarkedPage({ file, page, settings, onSize }: { file: File; page: number; settings: StampSettings; onSize: (size: { width: number; height: number }) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const marks = useRef<HTMLCanvasElement>(null)
  const [shown, setShown] = useState<{ page: number; width: number; height: number } | null>(null)

  useEffect(() => {
    let current = true
    const draw = async () => {
      const found = await (await openPdf(file)).getPage(page)
      const { width, height } = found.getViewport({ scale: 1 })
      if (!current || !canvas.current) return
      await renderPage(found, canvas.current, 640)
      if (!current) return
      setShown({ page, width, height })
      onSize({ width, height })
    }
    draw().catch((error) => {
      if (current && !isRenderCancelled(error)) setShown(null)
    })
    return () => {
      current = false
    }
  }, [file, page, onSize])

  useEffect(() => {
    const element = marks.current
    if (!element || !shown) return
    const scale = 1280 / shown.width
    element.width = 1280
    element.height = Math.round(shown.height * scale)
    drawMarks(element.getContext("2d")!, marksFor(shown.page, shown, settings, measureOnScreen), scale)
  }, [shown, settings])

  const shape = shown ?? { width: 595, height: 842 }
  return (
    <div className="flex justify-center rounded-md bg-muted p-4 [--tallest:min(22rem,44svh)] md:[--tallest:min(40rem,68svh)]">
      <div
        className="relative bg-white shadow-print"
        style={{ aspectRatio: `${shape.width} / ${shape.height}`, width: `min(100%, calc(var(--tallest) * ${shape.width / shape.height}))` }}
        role="img"
        aria-label={`Page ${page} with your words and numbers on it`}
      >
        <canvas ref={canvas} className={cn("absolute inset-0 size-full transition-opacity duration-[var(--dur-3)]", !shown && "opacity-0")} />
        <canvas ref={marks} className="absolute inset-0 size-full" />
        {!shown && <Skeleton className="absolute inset-0" aria-hidden="true" />}
      </div>
    </div>
  )
}

const WatermarkEditor = (props: EditorProps) => <WhenRead {...props}>{(pageCount) => <WatermarkBoard {...props} pageCount={pageCount} />}</WhenRead>

export const WatermarkWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={WatermarkEditor} toJob={asJob} next={["sign-pdf", "merge-pdf", "pdf-to-images", "compress-pdf"]} />
)
