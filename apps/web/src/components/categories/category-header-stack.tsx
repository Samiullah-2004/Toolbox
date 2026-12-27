"use client"

import { cn } from "cn"
import { LayerStack } from "@/components/stack/layer-stack"
import { categoryStacks, layerForTool } from "@/components/stack/specs"
import { useHoveredTool } from "@/components/categories/category-hover"
import type { CategoryId } from "@/lib/tools"

/**
 * The category's example file drawn as an exploded stack in the header. Pointing at (or focusing) a
 * tool in the list below pulls out the layer that tool changes; a tool that changes the whole file
 * opens the whole stack. Purely decorative: the list holds the information, so the header-size drawing
 * hides itself and its leader labels from assistive technology and takes no tab stops. Leader labels
 * from 1024px; none on smaller screens (CSS decides, so the server HTML is already right). Calm mode: the drawing is still and only the
 * label colour follows the list.
 */
export function CategoryHeaderStack({ id, className }: { id: CategoryId; className?: string }) {
  const spec = categoryStacks[id]
  const hovered = useHoveredTool()
  const layer = hovered ? layerForTool(hovered) : null
  const own = layer && layer.category === id ? layer : null

  return (
    <LayerStack
      spec={spec}
      size="header"
      labels="leaders-wide"
      active={own ? own.index : spec.active}
      arrival
      viewTransitionName={`category-${id}`}
      className={cn("w-full", className)}
    />
  )
}
