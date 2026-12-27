"use client"

// Pieces every server tool screen shares: the frame with the action button, and the chosen files.

import { AnimatePresence, LayoutGroup, m } from "motion/react"
import { Plus, RefreshCw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { EditorProps } from "@/components/tools/editor-workspace"
import { rowMotion } from "@/components/tools/list-motion"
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

/**
 * The chosen files, with a way to replace them or add more. A new file's row rises in, a removed one
 * slides out to the left, and the rest glide up to close the gap (calm mode: they only fade).
 */
export function Files({ tool, files, setFiles, chooseFiles }: Pick<EditorProps, "tool" | "files" | "setFiles" | "chooseFiles">) {
  return (
    <LayoutGroup>
      <div className="space-y-2">
        <AnimatePresence initial={false}>
          {files.map((file) => (
            <m.div key={fileKey(file)} layout="position" {...rowMotion} className="flex min-h-[72px] items-center gap-3 rounded-md border bg-card p-2">
              <FileThumb file={file} className="size-14" tag={fileTypeLabel(file)} />
              <div className="min-w-0 flex-1">
                <p className="type-label truncate">{file.name}</p>
                <p className="type-figures text-muted-foreground">
                  {fileTypeLabel(file)} &middot; {formatBytes(file.size)}
                </p>
              </div>
              {tool.multiple ? (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${file.name}`}
                  // by identity, not index: a row sliding out keeps its old index, so a quick second
                  // click must not remove the file that moved into its place
                  onClick={() => setFiles((current) => current.filter((f) => fileKey(f) !== fileKey(file)))}
                >
                  <X />
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={chooseFiles} className="max-sm:w-11 max-sm:px-0">
                  <RefreshCw />
                  <span className="max-sm:sr-only">Replace</span>
                </Button>
              )}
            </m.div>
          ))}
        </AnimatePresence>
        {tool.multiple && (
          <m.div layout="position" transition={rowMotion.transition}>
            <Button variant="outline" size="sm" onClick={chooseFiles}>
              <Plus />
              Add more
            </Button>
          </m.div>
        )}
      </div>
    </LayoutGroup>
  )
}
