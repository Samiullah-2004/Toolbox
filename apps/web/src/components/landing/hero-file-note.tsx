"use client"

import { useHeroFileOpened } from "@/components/three/hero-file-store"

/** Shown only after the person opened their own file in the hero: proof it stayed on the page */
export function HeroFileNote() {
  const opened = useHeroFileOpened()
  if (!opened) return null
  return <p className="type-small mt-3 font-semibold text-foreground">The file you opened above never left this page.</p>
}
