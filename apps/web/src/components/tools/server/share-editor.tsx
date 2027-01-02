"use client"

// Week 5: Temporary Share Link. The file is kept on the Toolbox server until the link stops working
// (after the time chosen, or after one download), then deleted. Anyone with the link can download it.

import { useState } from "react"
import { asJob, EditorWorkspace, type EditorProps } from "@/components/tools/editor-workspace"
import { ToggleField } from "@/components/tools/fields"
import { ChoiceCards, Notice } from "@/components/tools/media/media-parts"
import { Files, Shell } from "@/components/tools/server/parts"
import { ServerStatus } from "@/components/tools/server/server-editors"
import { ActionButton } from "@/components/tools/workspace-parts"
import { outputName } from "@/lib/download"
import { whenText } from "@/lib/format"
import { callServer } from "@/lib/server"
import type { Tool } from "@/lib/tools"

type Expiry = "1h" | "1d" | "7d"
const EXPIRY_TEXT: Record<Expiry, string> = { "1h": "1 hour", "1d": "1 day", "7d": "7 days" }

function ShareLinkEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const [expiry, setExpiry] = useState<Expiry>("1d")
  const [once, setOnce] = useState(false)

  const run = () =>
    onRun({
      working: "Making your link",
      run: async (signal, onProgress) => {
        const reply = await callServer("/share", { file, expiry, once: String(once) }, signal, onProgress)
        const made = JSON.parse(new TextDecoder().decode(reply.bytes)) as { id: string; expires: number }
        const url = `${window.location.origin}/s/${made.id}`
        const until = `${whenText(made.expires)}${once ? ", or until it is downloaded once" : ""}`
        return {
          bytes: new TextEncoder().encode(`${file.name}\n${url}\nWorks until ${until}.\n`),
          fileName: outputName(file.name, "link", "txt"),
          type: "text/plain",
          summary: `Anyone with this link can download ${file.name} until ${until}. Then the file is deleted.`,
          view: { kind: "link", url, note: `Works for ${EXPIRY_TEXT[expiry]}${once ? " or one download" : ""}. Send it on WhatsApp or anywhere.` },
        }
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton ready onClick={run}>{tool.actionLabel}</ActionButton>}>
      <ServerStatus />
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
      <ToggleField label="Only one download" hint="The link stops working after it is used once" checked={once} onChange={setOnce} />
      <Notice>
        Your file is kept on the Toolbox server until the link stops working, then deleted. Anyone you send the
        link to can download it, so only share it with people you trust.
      </Notice>
    </Shell>
  )
}

export function ShareLinkWorkspace({ tool }: { tool: Tool }) {
  return <EditorWorkspace tool={tool} Editor={ShareLinkEditor} toJob={asJob} />
}
