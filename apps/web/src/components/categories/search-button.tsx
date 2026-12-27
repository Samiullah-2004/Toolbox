"use client"

import { Search } from "lucide-react"
import { cn } from "cn"
import { openSearch } from "@/components/layout/command-search"
import { buttonVariants } from "@/components/ui/button"
import { tools } from "@/lib/tools"

/** A search field look-alike for people who already know the tool's name; it opens the command search */
export function SearchButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={openSearch}
      className={cn(
        "flex h-13 w-full max-w-xl items-center gap-3 rounded-md border border-input bg-card px-4 text-left text-muted-foreground transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:border-foreground hover:text-foreground",
        className
      )}
    >
      <Search className="size-5 shrink-0" aria-hidden="true" />
      <span className="flex-1 truncate">Search {tools.length} tools</span>
      <kbd className="kbd hidden text-muted-foreground sm:inline-flex" aria-hidden="true">
        /
      </kbd>
    </button>
  )
}

/** An outline "Search tools" button (the 404 page) that opens the same command search */
export function SearchToolsButton() {
  return (
    <button type="button" onClick={openSearch} className={buttonVariants({ variant: "outline", size: "lg" })}>
      <Search aria-hidden="true" />
      Search tools
    </button>
  )
}
