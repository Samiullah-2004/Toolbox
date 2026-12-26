"use client"

import { useEffect, useState } from "react"
import { AnimatePresence, m } from "motion/react"
import { cn } from "cn"
import { Mascot } from "@/components/brand/mascot"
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
 * Full-screen hint shown while a file is dragged over the page. With a tool, it also says what is
 * being dragged before it is let go ("1 PDF"), and if the tool can't open it, it says so and gives a
 * small shake, so nobody has to drop the file to find out. Mistri bobs while the file hovers.
 * Calm mode: no shake or bob; the outline flashes red instead (tm-stroke-flash).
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
          className="pointer-events-none fixed inset-0 z-[60] flex bg-background/85 p-3 backdrop-blur-md sm:p-6"
        >
          <m.div
            animate={wrong && !reduced ? { x: [0, -14, 12, -8, 5, 0] } : { x: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className={cn(
              "relative flex flex-1 flex-col items-center justify-center gap-3 rounded-[2rem] px-6 text-center transition-colors duration-300",
              wrong ? "bg-destructive/8" : "bg-marigold/10"
            )}
          >
            <svg aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
              <rect
                x="2"
                y="2"
                rx="30"
                style={{ width: "calc(100% - 4px)", height: "calc(100% - 4px)" }}
                fill="none"
                strokeWidth="4"
                className={cn("dash-march transition-colors", wrong ? "tm-stroke-flash stroke-destructive/70" : "stroke-marigold")}
              />
            </svg>
            <m.div
              initial={{ scale: 0.6, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 18 }}
            >
              {/* bobs gently while the file is in the air (a CSS loop: calm mode stops it) */}
              <div className={cn(!wrong && "tm-bob")}>
                <Mascot mood={wrong ? "oops" : "working"} className="w-36 sm:w-44" />
              </div>
            </m.div>
            {what && (
              <p
                className={cn(
                  "rounded-full px-3.5 py-1 text-sm font-semibold",
                  wrong ? "bg-destructive text-white dark:text-[#0a0b1a]" : "bg-[#0a0b1a] text-marigold"
                )}
              >
                {what}
              </p>
            )}
            {wrong && tool ? (
              <>
                <p className="title text-3xl sm:text-5xl">{tool.name} can&apos;t open this</p>
                <p className="max-w-md text-muted-foreground sm:text-lg">It takes {acceptLabel(tool)}. Let go and nothing changes.</p>
              </>
            ) : (
              <>
                <p className="title text-3xl sm:text-5xl">{title}</p>
                <p className="max-w-md text-muted-foreground sm:text-lg">{description}</p>
              </>
            )}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
