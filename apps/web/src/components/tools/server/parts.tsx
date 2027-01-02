"use client"

// Pieces most tool screens share: the frame with the action button, and the chosen files.

import { AnimatePresence, LayoutGroup, m } from "motion/react"
import { Plus, RefreshCw, X } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import type { EditorProps } from "@/components/tools/editor-workspace"
import { rowMotion } from "@/components/tools/list-motion"
import { fileKey, WorkspaceFooter } from "@/components/tools/workspace-parts"
import { FileThumb } from "@/components/upload/file-thumb"
import { formatBytes } from "@/lib/format"
import { fileTypeLabel, type Tool } from "@/lib/tools"

/** The choices, then the action bar under them */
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
export function Files({
  tool,
  files,
  setFiles,
  chooseFiles,
  detail,
  shown,
  onShow,
}: Pick<EditorProps, "tool" | "files" | "setFiles" | "chooseFiles"> & {
  /** What is known about a file besides its type and size ("1200 × 800") */
  detail?: (file: File) => string | null
  /** The file the preview shows, for tools with one; pressing another row shows that one */
  shown?: File
  onShow?: (file: File) => void
}) {
  const total = files.reduce((sum, file) => sum + file.size, 0)
  const pickable = !!onShow && files.length > 1
  return (
    <LayoutGroup>
      <div className="space-y-2">
        {tool.multiple && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="type-label">
              {files.length} {files.length === 1 ? "file" : "files"}
              <span className="type-figures ml-2 font-normal text-muted-foreground">{formatBytes(total)}</span>
            </p>
            <Button variant="outline" size="sm" onClick={chooseFiles}>
              <Plus />
              Add more
            </Button>
          </div>
        )}
        {/* layoutScroll: a long list scrolls inside its box, and Motion allows for that when it measures the rows */}
        <m.div layoutScroll className={cn("relative space-y-2", files.length > 4 && "max-h-80 overflow-y-auto")}>
          <AnimatePresence initial={false}>
            {files.map((file) => (
              <m.div
                key={fileKey(file)}
                layout={files.length <= 40 ? "position" : false}
                {...rowMotion}
                className={cn(
                  "relative flex min-h-[72px] items-center gap-3 rounded-md border bg-card p-2 transition-[border-color,box-shadow,background-color] duration-[var(--dur-2)]",
                  pickable && "hover:bg-hover",
                  pickable && shown === file && "border-foreground shadow-[inset_0_0_0_1px_var(--foreground)]"
                )}
              >
                <FileThumb file={file} className="size-14" tag={fileTypeLabel(file)} />
                <div className="min-w-0 flex-1">
                  <p className="type-label truncate">
                    {pickable ? (
                      // the whole row is the target, the name is its label
                      <button
                        type="button"
                        aria-pressed={shown === file}
                        onClick={() => onShow(file)}
                        className="max-w-full truncate rounded-sm text-left after:absolute after:inset-0 after:rounded-md"
                      >
                        <span className="sr-only">Preview </span>
                        {file.name}
                      </button>
                    ) : (
                      file.name
                    )}
                  </p>
                  <p className="type-figures text-muted-foreground">
                    {formatBytes(file.size)}
                    {detail?.(file) && <> &middot; {detail(file)}</>}
                  </p>
                </div>
                {tool.multiple ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="relative"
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
        </m.div>
      </div>
    </LayoutGroup>
  )
}
