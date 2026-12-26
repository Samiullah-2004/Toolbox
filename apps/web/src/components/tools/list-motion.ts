"use client"

import { useEffect, useRef, useState } from "react"
import { useIsPresent } from "motion/react"

const ease = [0.23, 1, 0.32, 1] as const

/**
 * Rows of a file list: a new row rises in, a removed row slides out to the left, and the others
 * glide into their new places (with `layout="position"` on the row). Put the rows in
 * <LayoutGroup><AnimatePresence initial={false}>, so the rows below a removed one close the gap
 * once it has gone. Calm mode keeps only the fades (Motion drops the movement and layout).
 */
export const rowMotion = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, x: -24, transition: { duration: 0.2, ease } },
  transition: {
    type: "spring",
    stiffness: 420,
    damping: 32,
    opacity: { duration: 0.22, ease },
    layout: { type: "spring", stiffness: 460, damping: 38 },
  },
} as const

/** Rows of a grid (page tiles): the same, a touch quicker */
export const tileMotion = {
  ...rowMotion,
  initial: { opacity: 0, y: 12, scale: 0.96 },
  animate: { opacity: 1, y: 0, scale: 1 },
} as const

/**
 * Drag and drop (dnd-kit) moves the rows itself, so the layout animation must not run for that
 * move as well, or a dropped row would jump back and glide in a second time. While a drag is on,
 * and for the change of order it ends with, the rows get a fixed `layoutDependency`, which tells
 * Motion to skip measuring them. Move up/down and Remove still glide.
 */
export function useSortingLayout() {
  const [sorting, setSorting] = useState(false)
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  return {
    /** pass to each row as `layoutDependency` */
    layoutDependency: sorting ? "sorting" : undefined,
    onDragStart: () => {
      cancelAnimationFrame(frame.current)
      setSorting(true)
    },
    /** call when the drag ends or is cancelled, after applying the new order */
    settle: () => {
      cancelAnimationFrame(frame.current)
      // two frames: the new order has been drawn before the rows are measured again
      frame.current = requestAnimationFrame(() => {
        frame.current = requestAnimationFrame(() => setSorting(false))
      })
    },
  }
}

/**
 * True while a removed row is still sliding out. Its buttons still hold the old index for those
 * 200 ms, so a quick second click (Remove twice, Move up) would act on the wrong file: give the row
 * `inert={leaving}` so it can't be clicked, focused or dragged while it goes.
 */
export function useLeaving() {
  return !useIsPresent()
}
