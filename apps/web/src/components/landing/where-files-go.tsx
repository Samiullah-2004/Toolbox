import Link from "next/link"
import { ArrowRight, ChevronDown } from "lucide-react"
import { cn } from "cn"
import { LayerStack } from "@/components/stack/layer-stack"
import { deviceStack, serverStack, type StackSpec } from "@/components/stack/specs"
import { HeroFileNote } from "@/components/landing/hero-file-note"
import { LineHeading } from "@/components/landing/line-heading"
import { categories, tools, type RunsOn } from "@/lib/tools"

const columns: { runsOn: RunsOn; title: string; text: string; spec: StackSpec }[] = [
  {
    runsOn: "browser",
    title: "On this device",
    text: "Your file is opened and changed inside this browser tab. It is never uploaded.",
    spec: deviceStack,
  },
  {
    runsOn: "server",
    title: "On our server",
    text: "Heavier jobs, like reading text from scans or turning a PDF into a Word file, run on our server. The file is deleted after 1 hour, or when its share link ends.",
    spec: serverStack,
  },
]

const toolsOn = (runsOn: RunsOn) => tools.filter((t) => t.runsOn === runsOn)

/**
 * The two places a file can go, each drawn as a small stack: this browser tab, or our server.
 * On the landing ("section") each column folds its tool list into a <details>; on /privacy ("page")
 * the full list shows, grouped by kind of file. The counts come from lib/tools.ts.
 */
export function WhereFilesGo({ variant = "section" }: { variant?: "section" | "page" }) {
  const page = variant === "page"
  const ColumnHeading = page ? "h2" : "h3"

  const body = (
    <div className={cn("grid gap-px bg-border md:grid-cols-2", page ? "border" : "mt-12 border sm:mt-16")}>
      {columns.map((column) => {
        const list = toolsOn(column.runsOn)
        return (
          <div key={column.runsOn} className="flex min-w-0 flex-col bg-card p-5 sm:p-8">
            <div className="mx-auto w-full max-w-96">
              <LayerStack spec={column.spec} size="panel" labels="none" arrival="view" />
            </div>
            <ColumnHeading className="type-h3 mt-6">
              <span className="lm-line">
                <span>
                  {column.title} <span className="type-figures-lg font-normal text-muted-foreground">· {list.length} tools</span>
                </span>
              </span>
            </ColumnHeading>
            <p className="type-prose mt-2 text-muted-foreground">{column.text}</p>
            {column.runsOn === "browser" && <HeroFileNote />}

            {page ? (
              <ToolsByCategory runsOn={column.runsOn} />
            ) : (
              <details className="group/list mt-5 border-t">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 type-label [&::-webkit-details-marker]:hidden">
                  See which tools
                  <ChevronDown
                    className="size-4 text-muted-foreground transition-transform duration-[var(--dur-3)] ease-[var(--ease-ui)] group-open/list:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <ul className="grid gap-x-6 pb-2 sm:grid-cols-2">
                  {list.map((tool) => (
                    <li key={tool.slug}>
                      <ToolTextLink slug={tool.slug} name={tool.name} />
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )
      })}
    </div>
  )

  if (page) return body

  return (
    <section id="where" aria-labelledby="where-title" className="dark studio section-y text-foreground">
      <div className="container-page">
        <LineHeading id="where-title" lines={["Where your file goes."]} />
        {body}
        <p className="mt-8">
          <Link href="/privacy" className="link-underline inline-flex min-h-11 items-center gap-2 type-label">
            Read the privacy page
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </p>
      </div>
    </section>
  )
}

function ToolsByCategory({ runsOn }: { runsOn: RunsOn }) {
  return (
    <div className="mt-6 grid gap-6 border-t pt-6 sm:grid-cols-2">
      {categories.map((category) => {
        const list = toolsOn(runsOn).filter((t) => t.category === category.id)
        if (list.length === 0) return null
        return (
          <div key={category.id} className="min-w-0">
            <h3 className="type-figures text-ink-3">{category.name}</h3>
            <ul className="mt-1">
              {list.map((tool) => (
                <li key={tool.slug}>
                  <ToolTextLink slug={tool.slug} name={tool.name} />
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}

function ToolTextLink({ slug, name }: { slug: string; name: string }) {
  return (
    <Link
      href={`/tools/${slug}`}
      transitionTypes={["nav-forward"]}
      className="flex min-h-11 items-center type-small text-foreground underline-offset-4 hover:underline"
    >
      {name}
    </Link>
  )
}
