"use client"

// Pieces every server tool screen shares: the frame with the action button, and the chosen files.

import { Plus, RefreshCw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { EditorProps } from "@/components/tools/editor-workspace"
import { fileKey, WorkspaceFooter } from "@/components/tools/workspace-parts"
import { FileThumb } from "@/components/upload/file-thumb"
import { formatBytes } from "@/lib/format"
import { fileTypeLabel, type Tool } from "@/lib/tools"

/** The frame every server tool shares: the choices, then the action */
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
