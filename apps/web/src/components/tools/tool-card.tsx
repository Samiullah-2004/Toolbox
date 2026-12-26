import Link from "next/link"
import { ArrowRight, CloudUpload, Lock } from "lucide-react"
import { cn } from "cn"
import { categoryStyles } from "@/lib/category-styles"
import type { Tool } from "@/lib/tools"
import { ToolIcon } from "@/components/tools/tool-icon"

/**
 * One tool to choose. The whole card is the link, the arrow is always visible (touch screens have
 * no hover), and where the file goes is said in words, not with a coloured dot that needs a legend.
 */
export function ToolCard({ tool, className, headingLevel = "h3" }: { tool: Tool; className?: string; headingLevel?: "h2" | "h3" }) {
  const styles = categoryStyles[tool.category]
  const Heading = headingLevel
  const onDevice = tool.runsOn === "browser"
  return (
    <Link
      href={`/tools/${tool.slug}`}
      style={{ "--spot-color": `var(--cat-${tool.category})` } as React.CSSProperties}
      className={cn(
        "spotlight group flex h-full items-start gap-4 rounded-2xl border bg-card p-5 transition-[translate,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
        "hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0 active:scale-[0.99]",
        styles.hoverBorder,
        styles.glow,
        className
      )}
    >
      <ToolIcon icon={tool.icon} category={tool.category} className="transition-transform duration-300 group-hover:scale-105" />
      <div className="min-w-0 flex-1">
        <Heading className="font-sans text-base font-semibold tracking-normal sm:text-lg">{tool.name}</Heading>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{tool.description}</p>
        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          {onDevice ? <Lock className="size-3.5 text-success" aria-hidden="true" /> : <CloudUpload className="size-3.5 text-teal" aria-hidden="true" />}
          {onDevice ? "On your device" : "Uses our server"}
        </p>
      </div>
      <span className="mt-1 flex size-9 shrink-0 items-center justify-center rounded-full bg-muted transition-[translate,background-color] duration-300 group-hover:translate-x-0.5 group-hover:bg-primary group-hover:text-primary-foreground">
        <ArrowRight className="size-4" aria-hidden="true" />
      </span>
    </Link>
  )
}
