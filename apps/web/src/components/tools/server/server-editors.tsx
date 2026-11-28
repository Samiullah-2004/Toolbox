"use client"

// The tools that run on the Toolbox server (apps/api): Compress PDF, OCR, PDF to Word, PDF to Excel.
// The file is sent over HTTPS, used for this one job, and not kept.

import { useState } from "react"
import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { asJob, EditorWorkspace, type EditorProps } from "@/components/tools/editor-workspace"
import { ChoiceCards, Notice } from "@/components/tools/media/media-parts"
import { Files, Shell } from "@/components/tools/server/parts"
import { ActionButton } from "@/components/tools/workspace-parts"
import { outputName } from "@/lib/download"
import { formatBytes } from "@/lib/format"
import { callServer, recheckServer, useServerStatus } from "@/lib/server"
import type { Tool } from "@/lib/tools"

const MB = 1024 * 1024
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

/** Says so before anyone uploads, if the server is down */
export function ServerStatus() {
  const status = useServerStatus()
  if (status !== "offline") return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-warning/15 px-3 py-2.5 text-sm">
      <span>The Toolbox server isn&apos;t answering right now, so this tool can&apos;t work. Your file is still here.</span>
      <Button variant="outline" size="sm" onClick={recheckServer}>
        <RefreshCw />
        Try again
      </Button>
    </div>
  )
}

/* ---------- Compress PDF ---------- */

function CompressPdfEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const [targetMB, setTargetMB] = useState(2)
  const alreadySmall = file.size <= targetMB * MB

  const run = () =>
    onRun({
      working: `Shrinking to under ${targetMB} MB`,
      run: async (signal, onProgress) => {
        const reply = await callServer("/compress-pdf", { file, target_mb: String(targetMB) }, signal, onProgress)
        const fits = reply.header("X-Fits") === "1"
        const pages = reply.header("X-Pages")
        return {
          bytes: reply.bytes,
          fileName: outputName(file.name, `under ${targetMB} MB`),
          type: "application/pdf",
          summary: fits
            ? `${formatBytes(file.size)} became ${formatBytes(reply.bytes.length)}, with all ${pages} pages kept.`
            : `This PDF can't get under ${targetMB} MB without becoming unreadable, so it is as small as it can be: ${formatBytes(reply.bytes.length)}.`,
        }
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton ready={!alreadySmall} onClick={run} hint="Choose a size smaller than the PDF">{tool.actionLabel}</ActionButton>}>
      <ServerStatus />
      <Files {...props} />
      <ChoiceCards
        name="pdf-target"
        label="Make it smaller than"
        value={targetMB}
        onChange={setTargetMB}
        className="grid-cols-2 sm:grid-cols-4"
        choices={[
          { value: 1, title: "1 MB", text: "Strict portals" },
          { value: 2, title: "2 MB", text: "Most online forms" },
          { value: 5, title: "5 MB", text: "Email attachment" },
          { value: 10, title: "10 MB", text: "Light clean-up" },
        ]}
      />
      {alreadySmall ? (
        <Notice tone="warning">This PDF is already under {targetMB} MB. Choose a smaller size.</Notice>
      ) : (
        <Notice>The pictures inside are made smaller only as much as needed. Text stays sharp and every page is kept.</Notice>
      )}
    </Shell>
  )
}

/* ---------- OCR ---------- */

function OcrEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const [language, setLanguage] = useState<"urdu" | "english" | "both">("both")

  const run = () =>
    onRun({
      working: "Reading the text",
      run: async (signal, onProgress) => {
        const reply = await callServer("/ocr", { file, language }, signal, onProgress)
        const { text, pages } = JSON.parse(new TextDecoder().decode(reply.bytes)) as { text: string; pages: number }
        const words = text.split(/\s+/).filter(Boolean).length
        return {
          bytes: new TextEncoder().encode(text),
          fileName: outputName(file.name, "text", "txt"),
          type: "text/plain",
          summary: words
            ? `${words} words read from ${pages} ${pages === 1 ? "page" : "pages"}. Check names and numbers before you use them.`
            : "No text was found. Try a sharper, straighter photo, or choose the right language.",
          view: words ? { kind: "text", text } : undefined,
        }
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton ready onClick={run}>{tool.actionLabel}</ActionButton>}>
      <ServerStatus />
      <Files {...props} />
      <ChoiceCards
        name="ocr-language"
        label="Language of the text"
        value={language}
        onChange={setLanguage}
        className="grid-cols-3"
        choices={[
          { value: "urdu", title: "Urdu", text: "اردو" },
          { value: "english", title: "English" },
          { value: "both", title: "Both", text: "Mixed papers" },
        ]}
      />
      <Notice>Clear, straight photos give the best results. Typed Urdu reads best; handwriting isn&apos;t supported.</Notice>
    </Shell>
  )
}

/* ---------- PDF to Word ---------- */

function PdfToWordEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const [layout, setLayout] = useState<"keep" | "text">("keep")

  const run = () =>
    onRun({
      working: "Rebuilding the layout",
      run: async (signal, onProgress) => {
        const reply = await callServer("/pdf-to-word", { file, layout }, signal, onProgress)
        return {
          bytes: reply.bytes,
          fileName: outputName(file.name, "Word", "docx"),
          type: DOCX,
          summary: `A Word file you can edit in Word, Google Docs or WPS${layout === "keep" ? ", laid out like the PDF" : ""}.`,
        }
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton ready onClick={run}>{tool.actionLabel}</ActionButton>}>
      <ServerStatus />
      <Files {...props} />
      <ChoiceCards
        name="word-layout"
        label="What to keep"
        value={layout}
        onChange={setLayout}
        className="sm:grid-cols-2"
        choices={[
          { value: "keep", title: "Keep the layout", text: "Looks like the PDF: columns, tables, pictures" },
          { value: "text", title: "Just the text", text: "Clean paragraphs, easy to edit" },
        ]}
      />
      <Notice>Scanned PDFs have no text inside. For those, use OCR first.</Notice>
    </Shell>
  )
}

/* ---------- PDF to Excel ---------- */

function PdfToExcelEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const [sheets, setSheets] = useState<"one" | "each">("one")

  const run = () =>
    onRun({
      working: "Finding the tables",
      run: async (signal, onProgress) => {
        const reply = await callServer("/pdf-to-excel", { file, sheets }, signal, onProgress)
        const count = Number(reply.header("X-Tables") ?? 1)
        return {
          bytes: reply.bytes,
          fileName: outputName(file.name, "tables", "xlsx"),
          type: XLSX,
          summary: `${count} ${count === 1 ? "table" : "tables"} found${count > 1 ? (sheets === "one" ? ", one under the other" : ", each on its own sheet") : ""}. Numbers are real numbers you can add up.`,
        }
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton ready onClick={run}>{tool.actionLabel}</ActionButton>}>
      <ServerStatus />
      <Files {...props} />
      <ChoiceCards
        name="excel-sheets"
        label="If there are several tables"
        value={sheets}
        onChange={setSheets}
        className="sm:grid-cols-2"
        choices={[
          { value: "one", title: "All in one sheet", text: "One under the other" },
          { value: "each", title: "A sheet for each", text: "Easier to sort and filter" },
        ]}
      />
      <Notice>Tables with lines or clear columns are found best, like marks sheets, fee schedules and bank statements.</Notice>
    </Shell>
  )
}

/* ---------- Exports, one per tool page ---------- */

export const CompressPdfWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={CompressPdfEditor} toJob={asJob} next={["sign-pdf", "merge-pdf", "split-pdf"]} />
)
export const OcrWorkspace = ({ tool }: { tool: Tool }) => <EditorWorkspace tool={tool} Editor={OcrEditor} toJob={asJob} />
export const PdfToWordWorkspace = ({ tool }: { tool: Tool }) => <EditorWorkspace tool={tool} Editor={PdfToWordEditor} toJob={asJob} />
export const PdfToExcelWorkspace = ({ tool }: { tool: Tool }) => <EditorWorkspace tool={tool} Editor={PdfToExcelEditor} toJob={asJob} />
