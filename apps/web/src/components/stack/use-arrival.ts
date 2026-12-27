"use client"

import { useEffect, useState, type RefObject } from "react"

/**
 * Arrival of a decorative stack (amendment A2.2): it mounts slightly closed and opens once.
 * - "view": opens the first time the drawing is 35% visible. One IntersectionObserver is shared by
 *   every stack on the page.
 * - true: opens on the next frame after mount.
 * Phases: "pending" (closed), "opening" (the staggered open is running), "done".
 * Only the drawing moves; text never waits. In calm the stylesheet ignores the phase, so the drawing
 * is at rest from the first paint.
 */
export type ArrivalPhase = "pending" | "opening" | "done"
export type Arrival = boolean | "view" | undefined

const THRESHOLD = 0.35
let shared: IntersectionObserver | null = null
const callbacks = new WeakMap<Element, () => void>()

function observer() {
  if (shared) return shared
  shared = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting || e.intersectionRatio < THRESHOLD) continue
        const cb = callbacks.get(e.target)
        if (!cb) continue
        callbacks.delete(e.target)
        shared?.unobserve(e.target)
        cb()
      }
    },
    { threshold: [THRESHOLD] },
  )
  return shared
}

/** Watch an element once; returns a function that stops watching. */
export function onceVisible(el: Element, cb: () => void): () => void {
  if (typeof IntersectionObserver === "undefined") {
    const id = requestAnimationFrame(cb)
    return () => cancelAnimationFrame(id)
  }
  callbacks.set(el, cb)
  const io = observer()
  io.observe(el)
  return () => {
    callbacks.delete(el)
    io.unobserve(el)
  }
}

/**
 * The arrival phase for a drawing. `openMs` is how long the staggered open takes (the last sheet's
 * delay plus its duration); after it the drawing switches to "done" and pulls are quick again.
 */
export function useArrival(ref: RefObject<Element | null>, arrival: Arrival, openMs: number): ArrivalPhase {
  const [phase, setPhase] = useState<ArrivalPhase>(arrival ? "pending" : "done")
  useEffect(() => {
    if (!arrival) return
    const el = ref.current
    if (!el) return
    let timer = 0
    let raf = 0
    const open = () => {
      // two frames, so the closed state is painted before the open starts
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => {
          setPhase("opening")
          timer = window.setTimeout(() => setPhase("done"), openMs)
        })
      })
    }
    const stop = arrival === "view" ? onceVisible(el, open) : (open(), () => {})
    return () => {
      stop()
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
    }
    // the arrival runs once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return phase
}
