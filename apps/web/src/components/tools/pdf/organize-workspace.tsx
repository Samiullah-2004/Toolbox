"use client"

import { useState } from "react"
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core"
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { AnimatePresence, LayoutGroup, m } from "motion/react"
import { ArrowRight, RotateCcw, RotateCw, Trash2, Undo2 } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { asJob, EditorWorkspace, type EditorProps } from "@/components/tools/editor-workspace"
import { tileMotion, useLeaving, useSortingLayout } from "@/components/tools/list-motion"
import { PdfPageThumb } from "@/components/tools/pdf/pdf-page-thumb"
import { pagesText, PdfCard, WhenRead } from "@/components/tools/pdf/pdf-parts"
import { Shell } from "@/components/tools/server/parts"
import { ActionButton } from "@/components/tools/workspace-parts"
import { outputName } from "@/lib/download"
import { runPdfJob } from "@/lib/pdf/engine"
import type { Tool } from "@/lib/tools"

interface PageItem {
  /** stable id for drag and drop */
  id: string
  /** original page number */
  page: number
  /** rotation the user added, in degrees (kept unbounded so the turn animation always goes the short way) */
  rotate: number
}

function PageBoard({ tool, files, chooseFiles, onRun, pageCount }: EditorProps & { pageCount: number }) {
  const file = files[0]
  const original = () => Array.from({ length: pageCount }, (_, i) => ({ id: `p${i + 1}`, page: i + 1, rotate: 0 }))
  const [items, setItems] = useState<PageItem[]>(original)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  // pages glide into the gap a removed page leaves; a drag is left to dnd-kit (see useSortingLayout).
  // Long documents skip the gliding, so a 200-page PDF doesn't measure 200 tiles on every change
  const sorting = useSortingLayout()
  const glide = items.length <= MAX_GLIDING
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    sorting.settle()
    if (!over || active.id === over.id) return
    setItems((current) => {
      const from = current.findIndex((item) => item.id === active.id)
      const to = current.findIndex((item) => item.id === over.id)
      return arrayMove(current, from, to)
    })
  }

  const rotate = (id: string, by: number) => setItems((current) => current.map((item) => (item.id === id ? { ...item, rotate: item.rotate + by } : item)))
  const rotateAll = (by: number) => setItems((current) => current.map((item) => ({ ...item, rotate: item.rotate + by })))
  const remove = (id: string) => setItems((current) => current.filter((item) => item.id !== id))

  const changed = items.length !== pageCount || items.some((item, i) => item.page !== i + 1 || item.rotate % 360 !== 0)

  const save = () =>
    onRun({
      working: "Putting your pages in order",
      run: async (signal) => {
        const pages = items.map((item) => ({ doc: 0, page: item.page, rotate: ((item.rotate % 360) + 360) % 360 }))
        const bytes = await runPdfJob({ kind: "assemble", files: [file], pages }, { signal })
        const turned = pages.filter((page) => page.rotate !== 0).length
        const removed = pageCount - items.length
        const parts = [pagesText(items.length), turned ? `${turned} turned` : null, removed ? `${removed} removed` : null]
        return { bytes, fileName: outputName(file.name, "organised"), summary: `${parts.filter(Boolean).join(", ")}.` }
      },
    })

  return (
    <Shell
      tool={tool}
      action={
        <ActionButton
          ready={items.length > 0 && changed}
          onClick={save}
          hint={items.length === 0 ? "Keep at least one page" : !changed ? "Move, turn or remove a page first" : undefined}
        >
          {tool.actionLabel}
        </ActionButton>
      }
    >
      <PdfCard file={file} detail={`${items.length} of ${pagesText(pageCount)}`} onReplace={chooseFiles} />

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => rotateAll(-90)}>
          <RotateCcw />
          Turn all left
        </Button>
        <Button variant="outline" size="sm" onClick={() => rotateAll(90)}>
          <RotateCw />
          Turn all right
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setItems(original())} disabled={!changed}>
          <Undo2 />
          Reset
        </Button>
        <p className="w-full text-xs text-muted-foreground sm:ml-auto sm:w-auto">Drag pages to change the order.</p>
      </div>

      {items.length === 0 ? (
        <div className="rounded-md border border-dashed px-4 py-10 text-center">
          <p className="font-medium">All pages removed</p>
          <Button variant="outline" className="mt-3" onClick={() => setItems(original())}>
            <Undo2 />
            Bring them back
          </Button>
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={sorting.onDragStart} onDragEnd={onDragEnd} onDragCancel={sorting.settle}>
          <SortableContext items={items.map((item) => item.id)} strategy={rectSortingStrategy}>
            <LayoutGroup>
              {/* one column below 400px, so each tile keeps three 44px buttons */}
              <ul className="grid grid-cols-1 gap-3 min-[25rem]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4">
                <AnimatePresence initial={false}>
                  {items.map((item, index) => (
                    <SortablePage
                      key={item.id}
                      item={item}
                      position={index + 1}
                      file={file}
                      glide={glide}
                      layoutDependency={sorting.layoutDependency}
                      onRotate={(by) => rotate(item.id, by)}
                      onRemove={() => remove(item.id)}
                    />
                  ))}
                </AnimatePresence>
              </ul>
            </LayoutGroup>
          </SortableContext>
        </DndContext>
      )}
    </Shell>
  )
}

const OrganizeEditor = (props: EditorProps) => <WhenRead {...props}>{(pageCount) => <PageBoard {...props} pageCount={pageCount} />}</WhenRead>

/** Reorder & Rotate: drag pages into a new order, turn pages, drop the ones you don't need */
export const OrganizeWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={OrganizeEditor} toJob={asJob} next={["sign-pdf", "split-pdf", "merge-pdf", "compress-pdf"]} />
)

/** Above this many pages the tiles stop gliding to new places (they still fade in and out) */
const MAX_GLIDING = 40

function SortablePage({
  item,
  position,
  file,
  glide,
  layoutDependency,
  onRotate,
  onRemove,
}: {
  item: PageItem
  position: number
  file: File
  glide: boolean
  layoutDependency: string | undefined
  onRotate: (by: number) => void
  onRemove: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id })
  const moved = item.page !== position
  const leaving = useLeaving()

  // Two layers: Motion moves the outer one (in, out, and gliding to a new place), dnd-kit moves the
  // inner one while it is dragged, so the two never fight over the same transform
  return (
    <m.li layout={glide ? "position" : false} layoutDependency={layoutDependency} {...tileMotion} inert={leaving} className={cn("relative", isDragging && "z-10")}>
      <div
        ref={setNodeRef}
        style={{ transform: CSS.Transform.toString(transform), transition }}
        className={cn(
          "group relative h-full rounded-md border bg-card p-2 transition-[box-shadow,scale] duration-[var(--dur-3)] ease-[var(--ease-enter)]",
          isDragging ? "z-10 scale-[1.02] shadow-lift" : "hover:shadow-print"
        )}
      >
        <div
          className="cursor-grab touch-manipulation rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing"
          aria-label={`Page ${item.page}, now in position ${position}. Press space to pick up and move.`}
          {...attributes}
          {...listeners}
        >
          <PdfPageThumb file={file} page={item.page} rotate={item.rotate} width={150} frame={1.35} className="w-full" />
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-0.5">
          <span className="type-figures pl-1 whitespace-nowrap">
            Page {item.page}
            {moved && (
              <span className="text-foreground">
                {" "}
                <ArrowRight className="inline size-3.5 align-[-0.15em]" aria-hidden="true" />
                <span className="sr-only">moved to </span> {position}
              </span>
            )}
          </span>
          <span className="-mr-1 ml-auto flex">
            <Button variant="ghost" size="icon" aria-label={`Turn page ${item.page} left`} onClick={() => onRotate(-90)}>
              <RotateCcw />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Turn page ${item.page} right`} onClick={() => onRotate(90)}>
              <RotateCw />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Remove page ${item.page}`} onClick={onRemove} className="hover:bg-destructive/10 hover:text-destructive">
              <Trash2 />
            </Button>
          </span>
        </div>
      </div>
    </m.li>
  )
}
