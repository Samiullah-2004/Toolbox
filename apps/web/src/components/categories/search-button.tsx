"use client"

import { Search } from "lucide-react"
import { openSearch } from "@/components/layout/command-search"
import { tools } from "@/lib/tools"

/** A quiet shortcut for people who already know the tool's name */
export function SearchButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={openSearch}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full border bg-card px-5 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground ${className ?? ""}`}
    >
      <Search className="size-4" aria-hidden="true" />
      Or search all {tools.length} tools
      <kbd className="ml-1 hidden rounded border bg-muted px-1.5 py-0.5 font-mono text-[0.7rem] sm:inline">/</kbd>
    </button>
  )
}
