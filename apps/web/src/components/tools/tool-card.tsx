import { ViewTransition } from "react"
import Link from "next/link"
import { ArrowUpRight, CloudUpload, Lock } from "lucide-react"
import { cn } from "cn"
import { categoryStyles } from "@/lib/category-styles"
import type { Tool } from "@/lib/tools"
import { ToolIcon } from "@/components/tools/tool-icon"

/**
 * One tool to choose. The whole card is the link, the arrow is always visible (touch screens have
 * no hover), and where the file goes is said in words, not with a coloured dot that needs a legend.
 * The icon carries a view-transition name so it flies into the header of the tool's page.
 */
export function ToolCard({ tool, className, headingLevel = "h3" }: { tool: Tool; className?: string; headingLevel?: "h2" | "h3" }) {
  const styles = categoryStyles[tool.category]
  const Heading = headingLevel
  const onDevice = tool.runsOn === "browser"
  return (
    <Link
      href={`/tools/${tool.slug}`}
      transitionTypes={["nav-forward"]}
      className={cn(
        "pressable group relative flex h-full flex-col gap-4 rounded-[1.4rem] border bg-card p-5 transition-[translate,box-shadow,border-color] duration-300 ease-[var(--ease-out)] sm:p-6",
        "hover:-translate-y-1 hover:shadow-[0_22px_50px_-24px]",
        styles.hoverBorder,
        styles.glow,
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <ViewTransition name={`tool-icon-${tool.slug}`} share="morph" default="none">
          <ToolIcon
            icon={tool.icon}
            category={tool.category}
            className="ring-1 ring-black/5 transition-transform duration-300 ease-[var(--ease-spring)] group-hover:-rotate-6 group-hover:scale-110 dark:ring-0"
          />
        </ViewTransition>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted transition-[rotate,background-color,color] duration-300 ease-[var(--ease-spring)] group-hover:rotate-45 group-hover:bg-primary group-hover:text-primary-foreground">
          <ArrowUpRight className="size-4.5" aria-hidden="true" />
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <Heading className="title text-xl leading-tight sm:text-[1.35rem]">{tool.name}</Heading>
        <p className="mt-1.5 text-[0.95rem] leading-relaxed text-muted-foreground">{tool.description}</p>
      </div>
      <p className="flex flex-wrap items-center gap-2 text-xs font-medium">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1",
            onDevice ? "bg-success/12 text-success" : "bg-muted text-muted-foreground"
          )}
        >
          {onDevice ? <Lock className="size-3.5" aria-hidden="true" /> : <CloudUpload className="size-3.5" aria-hidden="true" />}
          {onDevice ? "On your device" : "Uses our server"}
        </span>
        {tool.popular && <span className="rounded-full bg-marigold px-2.5 py-1 text-[#0a0b1a]">Popular</span>}
        {!tool.live && <span className="rounded-full border px-2.5 py-1 text-muted-foreground">Coming soon</span>}
      </p>
    </Link>
  )
}
