"use client"

import Link from "next/link"
import { History, X } from "lucide-react"
import { ToolIcon } from "@/components/tools/tool-icon"
import { forgetRecentTools, useRecentTools } from "@/lib/recent-tools"
import { getTool } from "@/lib/tools"

/** Tools this device used before, so a returning visitor can jump straight back in. Hidden when empty. */
export function RecentTools() {
  const recent = useRecentTools()
  if (recent.length === 0) return null
  return (
    <section aria-labelledby="recent-title" className="rise mx-auto mt-10 max-w-5xl rounded-3xl border bg-card/60 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="recent-title" className="flex items-center gap-2 font-sans text-sm font-semibold tracking-normal">
          <History className="size-4 text-muted-foreground" aria-hidden="true" />
          Recently used on this device
        </h2>
        <button
          type="button"
          onClick={() => {
            // this whole section disappears, so hand keyboard focus to the first category first
            document.querySelector<HTMLElement>('main a[href^="/category/"]')?.focus()
            forgetRecentTools()
          }}
          className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden="true" />
          Clear
        </button>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {recent.map((slug) => {
          const tool = getTool(slug)!
          return (
            <li key={slug}>
              <Link
                href={`/tools/${slug}`}
                className="flex min-h-11 items-center gap-2.5 rounded-xl border bg-background py-1.5 pr-4 pl-1.5 text-sm font-medium transition-[translate,border-color] hover:-translate-y-0.5 hover:border-primary/50 active:translate-y-0"
              >
                <ToolIcon icon={tool.icon} category={tool.category} size="sm" />
                {tool.name}
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
