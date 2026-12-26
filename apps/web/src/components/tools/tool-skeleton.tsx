"use client"

import { cn } from "cn"
import { useOffscreenPause } from "@/components/motion/use-offscreen-pause"

/**
 * A placeholder while something loads. Full mode: a band of light sweeps across it. Calm mode: it
 * gently pulses. The sweep pauses while the block is off screen. Pass `role="status"` and a label
 * when it stands for something the person is waiting for.
 */
export function Skeleton({ className, children, ...props }: Omit<React.ComponentProps<"div">, "ref">) {
  const ref = useOffscreenPause<HTMLDivElement>()
  return (
    <div ref={ref} className={cn("tm-skeleton tm-pausable", className)} {...props}>
      {children}
    </div>
  )
}

/** The scanner's "Finding the paper": a skeleton with a scan line travelling over it */
export function ScanSkeleton({ className, children, ...props }: Omit<React.ComponentProps<"div">, "ref">) {
  return (
    <Skeleton className={className} {...props}>
      <span aria-hidden="true" className="tm-scanline" />
      {children}
    </Skeleton>
  )
}
