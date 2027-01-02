"use client"

// Chosen files in an order that matters (Merge PDF, Images to PDF): drag a row by its grip, or use the
// arrows or the keyboard.

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core"
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { AnimatePresence, LayoutGroup, m } from "motion/react"
import { ArrowDown, ArrowUp, GripVertical, TriangleAlert, X } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { rowMotion, useLeaving, useSortingLayout } from "@/components/tools/list-motion"
import { fileKey } from "@/components/tools/workspace-parts"
import { formatBytes } from "@/lib/format"
import { fileTypeLabel } from "@/lib/tools"

export function SortableFiles({
  files,
  setFiles,
  thumb,
  detail,
  problem,
}: {
  files: File[]
  setFiles: React.Dispatch<React.SetStateAction<File[]>>
  /** the small picture of a file, 44px wide on phones and 56px on larger screens */
  thumb: (file: File) => React.ReactNode
  /** what is known besides type and size ("3 pages", "1200 × 800") */
  detail: (file: File) => string | null
  /** why a file can't be used */
  problem: (file: File) => string | null
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // a short press on touch screens, so scrolling the page still works
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  // rows glide when moved with the arrows or removed; a drag is left to dnd-kit (see useSortingLayout)
  const sorting = useSortingLayout()
  const move = (from: number, to: number) => setFiles((current) => arrayMove(current, from, to))
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    sorting.settle()
    if (!over || active.id === over.id) return
    move(
      files.findIndex((f) => fileKey(f) === active.id),
      files.findIndex((f) => fileKey(f) === over.id)
    )
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={sorting.onDragStart} onDragEnd={onDragEnd} onDragCancel={sorting.settle}>
      <SortableContext items={files.map(fileKey)} strategy={verticalListSortingStrategy}>
        <LayoutGroup>
          <ul className="space-y-2">
            <AnimatePresence initial={false}>
              {files.map((file, i) => (
                <SortableFileRow
                  key={fileKey(file)}
                  file={file}
                  index={i}
                  count={files.length}
                  thumb={thumb(file)}
                  detail={detail(file)}
                  problem={problem(file)}
                  layoutDependency={sorting.layoutDependency}
                  onMove={move}
                  onRemove={() => setFiles((current) => current.filter((f) => f !== file))}
                />
              ))}
            </AnimatePresence>
          </ul>
        </LayoutGroup>
      </SortableContext>
    </DndContext>
  )
}

function SortableFileRow({
  file,
  index,
  count,
  thumb,
  detail,
  problem,
  layoutDependency,
  onMove,
  onRemove,
}: {
  file: File
  index: number
  count: number
  thumb: React.ReactNode
  detail: string | null
  problem: string | null
  layoutDependency: string | undefined
  onMove: (from: number, to: number) => void
  onRemove: () => void
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: fileKey(file),
  })
  const leaving = useLeaving()

  // Two layers: Motion moves the outer one (in, out, and gliding to a new place), dnd-kit moves the
  // inner one while it is dragged, so the two never fight over the same transform
  return (
    <m.li layout="position" layoutDependency={layoutDependency} {...rowMotion} inert={leaving} className={cn("relative", isDragging && "z-10")}>
      {/* A print: grip, numbered first page, name and facts, then the actions. On phones the actions sit
          under the name, so every button keeps its 44px at 320px wide. A dragged row lifts (shadow-lift,
          1.02) and settles back without bounce. */}
      <div
        ref={setNodeRef}
        style={{ transform: CSS.Transform.toString(transform), transition }}
        className={cn(
          "relative grid min-h-[72px] grid-cols-[2.75rem_2.75rem_minmax(0,1fr)] items-center gap-x-1.5 gap-y-0.5 rounded-md border bg-card p-2 transition-[box-shadow,scale] duration-[var(--dur-3)] ease-[var(--ease-enter)] sm:grid-cols-[2.75rem_3.5rem_minmax(0,1fr)_auto] sm:gap-x-3",
          isDragging && "z-10 scale-[1.02] shadow-lift",
          problem && "border-destructive/50"
        )}
      >
        <button
          ref={setActivatorNodeRef}
          type="button"
          aria-label={`Drag to reorder ${file.name}`}
          className="flex h-14 w-11 cursor-grab touch-none items-center justify-center rounded-sm text-muted-foreground transition-colors duration-[var(--dur-2)] hover:bg-hover hover:text-foreground active:cursor-grabbing max-sm:row-span-2"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" />
        </button>
        <span className="relative max-sm:row-span-2">
          {thumb}
          <span className="type-figures absolute -top-1.5 -left-1.5 flex size-5 items-center justify-center rounded-xs bg-foreground text-background">
            <span className="sr-only">Number </span>
            {index + 1}
          </span>
        </span>
        <div className="min-w-0 self-end sm:self-center">
          <p className="type-label truncate">{file.name}</p>
          {problem ? (
            <p className="flex items-center gap-1 text-sm text-destructive">
              <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
              {problem}
            </p>
          ) : (
            <p className="type-figures text-muted-foreground">
              {fileTypeLabel(file)} &middot; {formatBytes(file.size)}
              {detail && <> &middot; {detail}</>}
            </p>
          )}
        </div>
        <div className="flex items-center max-sm:col-start-3">
          <Button variant="ghost" size="icon" aria-label={`Move ${file.name} up`} disabled={index === 0} onClick={() => onMove(index, index - 1)}>
            <ArrowUp />
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Move ${file.name} down`} disabled={index === count - 1} onClick={() => onMove(index, index + 1)}>
            <ArrowDown />
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Remove ${file.name}`} onClick={onRemove}>
            <X />
          </Button>
        </div>
      </div>
    </m.li>
  )
}
