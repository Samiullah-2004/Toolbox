import { ViewTransition } from "react"
import { ArrowRight } from "lucide-react"
import { cn } from "cn"
import type { Tool } from "@/lib/tools"
import { PopularBadge } from "@/components/tools/popular-badge"
import { SpotlightLink } from "@/components/tools/spotlight-link"
import { ToolIcon } from "@/components/tools/tool-icon"

/**
 * One tool to choose, as a ruled row: icon, name and what it does, then where the file goes. The whole
 * row is the link and the arrow is always visible (touch screens have no hover). Where the file goes is
 * said in words next to its dot, so the dot never needs a legend. The icon carries a view-transition
 * name, so it flies into the header of the tool's page.
 *
 * Hover and focus: the row takes the hover surface, the icon's paper edge deepens from 3px to 5px and
 * the arrow nudges 3px (140ms, full motion only). Calm mode keeps the surface change.
 */
export function ToolCard({ tool, className, headingLevel = "h3" }: { tool: Tool; className?: string; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel
  const onDevice = tool.runsOn === "browser"
  return (
    <SpotlightLink
      href={`/tools/${tool.slug}`}
      transitionTypes={["nav-forward"]}
      className={cn(
        "group grid h-full min-h-[76px] grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-4 p-4 transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:bg-hover focus-visible:bg-hover sm:p-5",
        "motion-safe:hover:[--tool-icon-edge:5px] motion-safe:focus-visible:[--tool-icon-edge:5px]",
        className
      )}
    >
      <ViewTransition name={`tool-icon-${tool.slug}`} share="morph" default="none">
        <ToolIcon icon={tool.icon} category={tool.category} />
      </ViewTransition>
      <div className="min-w-0">
        <Heading className="type-title">{tool.name}</Heading>
        <p className="mt-1 text-[0.9375rem] leading-snug text-muted-foreground">{tool.description}</p>
        <p className="type-figures mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={cn("size-2 shrink-0 rounded-full", onDevice ? "bg-success" : "border-[1.5px] border-muted-foreground")}
            />
            {onDevice ? "On your device" : "Uses our server"}
          </span>
          {tool.popular && <PopularBadge />}
          {!tool.live && <span className="rounded-sm border px-1.5 py-0.5 leading-4">Coming soon</span>}
        </p>
      </div>
      <ArrowRight
        aria-hidden="true"
        className="mt-1 size-5 text-ink-3 transition-[translate,color] duration-[var(--dur-2)] ease-[var(--ease-ui)] group-hover:text-foreground group-focus-visible:text-foreground motion-safe:group-hover:translate-x-[3px] motion-safe:group-focus-visible:translate-x-[3px]"
      />
    </SpotlightLink>
  )
}
