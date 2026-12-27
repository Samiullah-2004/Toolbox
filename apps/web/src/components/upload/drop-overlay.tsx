"use client"

import { useEffect, useState } from "react"
import { AnimatePresence, m } from "motion/react"
import { cn } from "cn"
import { Tray } from "@/components/upload/tray"
import { acceptLabel, kindFromMime, kindNoun, type FileKind, type Tool } from "@/lib/tools"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"

/** "1 PDF", "3 images", "2 audio files" */
function countOf(count: number, kind: FileKind) {
  const noun = kindNoun(kind)
  if (kind === "audio") return `${count} audio ${count === 1 ? "file" : "files"}`
  return `${count} ${noun}${count === 1 ? "" : "s"}`
}

/** What the dragged files are, read from their MIME types while they are still in the air */
function useDraggedKinds(enabled: boolean) {
  const [kinds, setKinds] = useState<(FileKind | null)[]>([])
  useEffect(() => {
    if (!enabled) return
    const read = (event: DragEvent) => {
      const items = Array.from(event.dataTransfer?.items ?? []).filter((item) => item.kind === "file")
      if (items.length) setKinds(items.map((item) => kindFromMime(item.type)))
    }
    window.addEventListener("dragenter", read)
    return () => window.removeEventListener("dragenter", read)
  }, [enabled])
  return kinds
}

/**
 * Full-screen hint shown while a file is dragged over the page: an empty tray with a phantom slab
 * floating above it, waiting for the file. With a tool, it also says what is being dragged before it
 * is let go ("2 PDFs"), and if the tool can't open it, the lines turn red, the drawing gives one small
 * shake and it says so, so nobody has to drop the file to find out. Calm mode: no float or shake.
 */
export function DropOverlay({
  active,
  title,
  description,
  tool,
}: {
  active: boolean
  title: string
  description: string
  tool?: Tool
}) {
  const reduced = useReducedMotionSafe()
  const kinds = useDraggedKinds(!!tool)
  const known = kinds.filter((k): k is FileKind => k !== null)
  const accepts = tool?.kinds && !tool.kinds.includes("any") ? tool.kinds : null
  // only "wrong" when every file's type is known for sure and none of them fit
  const wrong = !!accepts && kinds.length > 0 && known.length === kinds.length && known.every((k) => !accepts.includes(k))
  const sameKind = known.length === kinds.length && known.length > 0 && known.every((k) => k === known[0]) ? known[0] : null
  const what = sameKind ? countOf(kinds.length, sameKind) : kinds.length > 1 ? `${kinds.length} files` : null

  return (
    <AnimatePresence>
      {active && (
        <m.div
          role="status"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="pointer-events-none fixed inset-0 z-[60] flex bg-background/92 p-3 sm:p-6"
          style={{ "--tm-well": "var(--background)" } as React.CSSProperties}
        >
          <div className={cn("relative flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center", wrong && "tm-tray-wrong")}>
            <svg aria-hidden="true" className="tm-outline">
              <rect x="1" y="1" rx="8" style={{ width: "calc(100% - 2px)", height: "calc(100% - 2px)" }} />
            </svg>
            <m.div
              animate={wrong && !reduced ? { x: [0, -4, 4, -4, 4, 0] } : { x: 0 }}
              transition={{ duration: 0.24, ease: "linear" }}
              className="mb-4"
            >
              <Tray category={tool?.category} width={160} maxHeight={160} phantom hover wrong={wrong} />
            </m.div>
            {what && (
              <p className={cn("type-figures-lg rounded-xs px-2 py-0.5", wrong ? "bg-destructive/10 text-destructive" : "bg-muted text-foreground")}>{what}</p>
            )}
            {wrong && tool ? (
              <>
                <p className="type-h2 text-balance">{tool.name} can&apos;t open this.</p>
                <p className="type-lead text-balance">It takes {acceptLabel(tool)}. Let go and nothing changes.</p>
              </>
            ) : (
              <>
                <p className="type-h2 text-balance">{title}</p>
                <p className="type-lead text-balance">{description}</p>
              </>
            )}
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
