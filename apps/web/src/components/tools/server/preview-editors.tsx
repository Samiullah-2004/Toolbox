"use client"

// Screens for the tools whose server is built in Week 5. Every step works (choosing a file,
// the settings, progress, Cancel, the result) so the tools can be tried and tested now. Nothing is
// uploaded; at the end people get a clearly marked sample of the result, never their own file.

import { useState } from "react"
import { Plus, RefreshCw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { asJob, EditorWorkspace, type EditorProps, type Job } from "@/components/tools/editor-workspace"
import { ChoiceCards } from "@/components/tools/media/media-parts"
import { ActionButton, fileKey, WorkspaceFooter, type ResultView } from "@/components/tools/workspace-parts"
import { FileThumb } from "@/components/upload/file-thumb"
import { formatBytes } from "@/lib/format"
import { sampleName, simulateWork } from "@/lib/samples"
import { fileTypeLabel, type Tool } from "@/lib/tools"

/** A sample job: waits like the real tool, then hands back an example result */
function sampleJob(
  tool: Tool,
  working: string,
  make: () => Promise<{ bytes: Uint8Array; fileName: string; type: string; summary: string; view?: ResultView }>
): Job {
  return {
    working,
    run: async (signal, onProgress) => {
      await simulateWork(signal, onProgress)
      return { ...(await make()), sample: { week: tool.week } }
    },
  }
}

/** The frame every preview tool shares: the choices, then the action. The page above says it is a preview. */
export function Shell({ tool, children, action }: { tool: Tool; children: React.ReactNode; action: React.ReactNode }) {
  return (
    <>
      <div className="space-y-4 p-4 sm:p-6">{children}</div>
      <WorkspaceFooter tool={tool}>{action}</WorkspaceFooter>
    </>
  )
}

/** The chosen files, with a way to replace them or add more */
export function Files({ tool, files, setFiles, chooseFiles }: Pick<EditorProps, "tool" | "files" | "setFiles" | "chooseFiles">) {
  return (
    <div className="space-y-2">
      {files.map((file, i) => (
        <div key={fileKey(file)} className="flex items-center gap-3 rounded-2xl border bg-background p-2">
          <FileThumb file={file} className="size-12" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{file.name}</p>
            <p className="text-xs text-muted-foreground">
              {fileTypeLabel(file)} &middot; {formatBytes(file.size)}
            </p>
          </div>
          {tool.multiple ? (
            <Button variant="ghost" size="icon-sm" aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((_, at) => at !== i))}>
              <X />
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={chooseFiles}>
              <RefreshCw />
              Replace
            </Button>
          )}
        </div>
      ))}
      {tool.multiple && (
        <Button variant="outline" size="sm" onClick={chooseFiles}>
          <Plus />
          Add more
        </Button>
      )}
    </div>
  )
}

/* ---------- Temporary share link (Week 5) ---------- */

function ShareLinkEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const [expiry, setExpiry] = useState<"1h" | "1d" | "7d">("1d")
  const [once, setOnce] = useState(false)
  const expiryText = { "1h": "1 hour", "1d": "1 day", "7d": "7 days" }[expiry]

  const run = () =>
    onRun(
      sampleJob(tool, "Making your link", async () => {
        const url = "https://toolbox.pk/s/sample"
        return {
          bytes: new TextEncoder().encode(`${url}\nStops working after ${expiryText}${once ? ", or after one download" : ""}.\n`),
          fileName: sampleName(file.name, "link", "txt"),
          type: "text/plain",
          summary: `A link to ${file.name} that stops working after ${expiryText}${once ? " or the first download" : ""}. Then the file is deleted.`,
          view: { kind: "link", url, note: "Sample link: it doesn't open anything yet. Real links arrive in Week 5." },
        }
      })
    )

  return (
    <Shell tool={tool} action={<ActionButton ready onClick={run}>{tool.actionLabel}</ActionButton>}>
      <Files {...props} />
      <ChoiceCards
        name="share-expiry"
        label="The link stops working after"
        value={expiry}
        onChange={setExpiry}
        className="grid-cols-3"
        choices={[
          { value: "1h", title: "1 hour" },
          { value: "1d", title: "1 day" },
          { value: "7d", title: "7 days" },
        ]}
      />
      <label className="flex cursor-pointer items-center gap-3 rounded-2xl border p-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/[0.06]">
        <input type="checkbox" checked={once} onChange={(event) => setOnce(event.target.checked)} className="size-4 accent-primary" />
        <span>
          <span className="block font-semibold">Only one download</span>
          <span className="block text-xs text-muted-foreground">The link stops working after it is used once</span>
        </span>
      </label>
    </Shell>
  )
}

/* ---------- Exports, one per tool page ---------- */

const preview = (Editor: React.ComponentType<EditorProps>) =>
  function PreviewWorkspace({ tool }: { tool: Tool }) {
    return <EditorWorkspace tool={tool} Editor={Editor} toJob={asJob} />
  }

export const ShareLinkWorkspace = preview(ShareLinkEditor)
