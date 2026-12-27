"use client"

import { cn } from "cn"
import { useScrolledPast } from "@/hooks/use-scrolled-past"

/**
 * The sticky header: a solid page-coloured bar (no blur, so text under it never smears and weak
 * phones do not pay for a backdrop filter). Once the page is scrolled it casts a short shadow down,
 * from the site's one top-left light, so the user knows they are not at the top.
 */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const scrolled = useScrolledPast(8)
  return (
    <header
      data-scrolled={scrolled || undefined}
      className={cn(
        "site-header sticky top-0 z-40 w-full border-b bg-background",
        // the shadow sits on a layer whose opacity changes, so no box-shadow is animated
        "after:pointer-events-none after:absolute after:inset-0 after:shadow-[0_8px_24px_-16px_rgb(0_0_0/0.25)] after:opacity-0",
        "after:transition-opacity after:duration-[var(--dur-3)] after:ease-[var(--ease-ui)] data-scrolled:after:opacity-100"
      )}
    >
      {children}
    </header>
  )
}
