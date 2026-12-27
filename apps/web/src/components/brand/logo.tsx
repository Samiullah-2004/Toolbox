import Link from "next/link"
import { cn } from "cn"

/**
 * The mark: three slabs of one file pulled apart along a single axis, drawn in axonometric (30°-ish)
 * like a part in an exploded-view drawing. The back slab is an outline, the middle one is filled with
 * the surface colour so it hides the lines behind it (hidden-line drawing), and the front one is solid
 * ink. Everything is currentColor plus one surface colour, so it is right in both themes and inside
 * any panel: set --logo-paper to that panel's colour (for example var(--popover) in a menu).
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      className={cn("size-6 shrink-0", className)}
    >
      <path d="M12 4 21 1v13l-9 3Z" />
      <path d="M7 7l9-3v13l-9 3Z" fill="var(--logo-paper, var(--background))" />
      <path d="M2 10l9-3v13l-9 3Z" fill="currentColor" />
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="Toolbox home"
      className={cn("flex h-11 shrink-0 items-center gap-2 rounded-sm text-foreground", className)}
    >
      <LogoMark />
      {/* Archivo 700 at 112% width: the one place the wide cut is used at text size */}
      {/* folded phones (280px) keep only the mark, or the header would be wider than the screen */}
      <span className="max-[19.9rem]:hidden font-display text-[1.1875rem] leading-none font-bold tracking-[-0.01em] [font-stretch:112%]">
        Toolbox
      </span>
    </Link>
  )
}
