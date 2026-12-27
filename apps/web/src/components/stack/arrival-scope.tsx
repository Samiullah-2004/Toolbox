"use client"

import { useRef, type CSSProperties, type ReactNode } from "react"
import { useArrival } from "./use-arrival"

/**
 * A drawing's view box that carries the arrival phase (data-arrival), so a server-rendered drawing can
 * arrive without becoming a client component itself. The stylesheet does the rest.
 */
export function ArrivalScope({
  arrival,
  openMs,
  className,
  style,
  children,
}: {
  arrival: boolean | "view"
  openMs: number
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const phase = useArrival(ref, arrival, openMs)
  return (
    <div ref={ref} className={className} style={style} data-arrival={`${arrival === "view" ? "view" : "mount"}-${phase}`}>
      {children}
    </div>
  )
}
