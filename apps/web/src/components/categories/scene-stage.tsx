"use client"

import { useEffect, useRef } from "react"
import { cn } from "cn"
import { CategoryScene } from "@/components/categories/category-scene"
import type { CategoryId } from "@/lib/tools"

/**
 * The category's scene at poster size, for the top of its page. It plays once when the page opens
 * and again whenever the pointer comes over it or it is tapped.
 */
export function SceneStage({ id, className }: { id: CategoryId; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)

  const play = () => {
    const el = ref.current
    if (!el) return
    el.removeAttribute("data-play")
    void el.offsetWidth // restart the CSS animations
    el.setAttribute("data-play", "")
  }

  useEffect(() => {
    const timer = window.setTimeout(play, 250)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div ref={ref} className={cn("tile", className)} onPointerEnter={play} onPointerDown={play} aria-hidden="true">
      <CategoryScene id={id} className="h-full w-full" />
    </div>
  )
}
