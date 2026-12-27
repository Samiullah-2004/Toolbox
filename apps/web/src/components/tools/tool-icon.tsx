import { cn } from "cn"
import { icons, type IconName } from "@/lib/icons"
import type { CategoryId } from "@/lib/tools"

/**
 * A tool's icon drawn as a slab of paper: an ink glyph on a square face with a hairline edge, and the
 * category's colour as the slab's thickness, offset down and to the right (the site's one light
 * comes from the top-left). The footprint is exactly the size, so it lines up like the old tile.
 *
 * The thickness offset is `--tool-icon-edge` (default 3px). Set it on the icon or any ancestor to
 * deepen the slab, e.g. on hover: `motion-safe:hover:[--tool-icon-edge:5px]` on a card. With full
 * motion it eases in 140 ms; in calm it changes without moving.
 */
const sizes = {
  sm: { box: "size-8", glyph: "[&_svg]:size-4" },
  md: { box: "size-11", glyph: "[&_svg]:size-5" },
  lg: { box: "size-14", glyph: "[&_svg]:size-[1.625rem]" },
}

// Full class names so Tailwind can see them at build time
const edges: Record<CategoryId, string> = {
  pdf: "after:bg-fill-pdf",
  video: "after:bg-fill-video",
  audio: "after:bg-fill-audio",
  image: "after:bg-fill-image",
  speech: "after:bg-fill-speech",
  utility: "after:bg-fill-utility",
}

export function ToolIcon({
  icon,
  category,
  size = "md",
  className,
}: {
  icon: IconName
  category: CategoryId
  size?: keyof typeof sizes
  className?: string
}) {
  const Icon = icons[icon]
  return (
    <span
      className={cn(
        "relative isolate inline-flex shrink-0",
        // the thickness: the same square as the face, behind it, pushed out by the edge offset
        "after:absolute after:top-0 after:left-0 after:-z-10 after:size-[calc(100%-3px)] after:[translate:var(--tool-icon-edge,3px)_var(--tool-icon-edge,3px)] motion-safe:after:transition-[translate] motion-safe:after:duration-[var(--dur-2)] motion-safe:after:ease-[var(--ease-ui)]",
        edges[category],
        sizes[size].box,
        className
      )}
    >
      <span
        className={cn(
          "flex size-[calc(100%-3px)] items-center justify-center border bg-card text-foreground dark:bg-muted",
          sizes[size].glyph
        )}
      >
        <Icon aria-hidden="true" strokeWidth={1.75} />
      </span>
    </span>
  )
}
