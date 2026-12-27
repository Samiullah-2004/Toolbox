import { Suspense, ViewTransition } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, ChevronDown, CloudUpload, Hammer, Lightbulb, ListChecks, Lock } from "lucide-react"
import { cn } from "cn"
import { ChainBar } from "@/components/tools/chain-bar"
import { RememberTool } from "@/components/tools/remember-tool"
import { StepBar } from "@/components/tools/step-bar"
import { ToolSessionProvider } from "@/components/tools/tool-session"
import { ToolCard } from "@/components/tools/tool-card"
import { ToolIcon } from "@/components/tools/tool-icon"
import { ToolWorkspace } from "@/components/tools/tool-workspace"
import { PageTransition } from "@/components/motion/page-transition"
import {
  DAILY_SERVER_JOBS,
  fileNoun,
  getCategory,
  getTool,
  hasPageLimit,
  maxFileSizeMB,
  relatedTools,
  SERVER_PAGE_LIMIT,
  tools,
  type Tool,
} from "@/lib/tools"

export function generateStaticParams() {
  return tools.map((tool) => ({ slug: tool.slug }))
}

export async function generateMetadata({ params }: PageProps<"/tools/[slug]">): Promise<Metadata> {
  const { slug } = await params
  const tool = getTool(slug)
  if (!tool) return {}
  return {
    title: `${tool.name}: free online tool`,
    description: `${tool.description} Free, no watermark${tool.runsOn === "browser" ? ", and your file never leaves your device" : ""}.`,
  }
}

// The page shell renders right away on client navigation; everything that
// depends on the tool streams in behind a matching skeleton.
export default function ToolPage({ params }: PageProps<"/tools/[slug]">) {
  return (
    <main id="main" className="flex-1">
      <Suspense fallback={<ToolPageSkeleton />}>
        <ToolPageContent params={params} />
      </Suspense>
    </main>
  )
}

/**
 * Step 3 of the flow: do the job. A compact header (back, privacy, the tool's name), the three steps,
 * the work area at full width, and the help folded away below it (progressive disclosure).
 */
async function ToolPageContent({ params }: { params: PageProps<"/tools/[slug]">["params"] }) {
  const { slug } = await params
  const tool = getTool(slug)
  if (!tool) notFound()
  const category = getCategory(tool.category)

  return (
    <PageTransition>
      <RememberTool slug={tool.slug} />
      <section aria-labelledby="tool-title" className="container-page max-w-5xl pt-3 pb-5 sm:pt-6 sm:pb-7">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <Link
            href={`/category/${category.id}`}
            transitionTypes={["nav-back"]}
            className="type-label -ml-2 inline-flex min-h-11 items-center gap-2 rounded-sm px-2 text-muted-foreground transition-colors duration-[var(--dur-2)] hover:bg-hover hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span className="sr-only">Back to </span>
            {category.name}
          </Link>
          <PrivacyNote tool={tool} className="max-sm:hidden" />
        </div>

        <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 sm:mt-4 sm:gap-x-5">
          <ViewTransition name={`tool-icon-${tool.slug}`} share="morph" default="none">
            <ToolIcon icon={tool.icon} category={tool.category} size="lg" className="max-sm:size-11 max-sm:[&_svg]:size-5 sm:row-span-2" />
          </ViewTransition>
          <h1 id="tool-title" className="type-tool-h1 min-w-0 text-balance sm:self-end">
            {tool.name}
          </h1>
          <p className="type-lead col-span-2 mt-2 sm:col-span-1 sm:col-start-2 sm:mt-1.5 sm:self-start">{tool.description}</p>
        </div>
        <PrivacyNote tool={tool} className="mt-3 sm:hidden" />
      </section>

      <ToolSessionProvider>
        <div className="container-page max-w-5xl space-y-4 pb-14 sm:pb-20">
          {!tool.live && (
            <div className="flex items-start gap-3 rounded-md bg-warning/10 p-3 pr-4">
              <Hammer className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
              <div>
                <p className="type-label">This tool is still being built.</p>
                <p className="text-[0.9375rem] text-muted-foreground">It arrives in Week {tool.week}. Please check back soon.</p>
              </div>
            </div>
          )}
          <ChainBar slug={tool.slug} />
          <StepBar input={tool.input} />
          <ToolWorkspace slug={tool.slug} />
          <Help tool={tool} />
        </div>
      </ToolSessionProvider>

      <section aria-labelledby="next-title" className="border-t">
        <div className="container-page max-w-5xl py-12 sm:py-16">
          <h2 id="next-title" className="type-h2">
            You might need next
          </h2>
          <ul className="hairline-grid mt-6 lg:grid-cols-3">
            {relatedTools(tool, 3).map((related) => (
              <li key={related.slug}>
                <ToolCard tool={related} />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </PageTransition>
  )
}

/** Where the file goes, in the header: a green lock for the device, an ink-2 cloud for our server */
function PrivacyNote({ tool, className }: { tool: Tool; className?: string }) {
  const onDevice = tool.runsOn === "browser"
  return (
    <p className={cn("flex items-center gap-2 text-[0.9375rem] text-muted-foreground", className)}>
      {onDevice ? (
        <Lock className="size-4 shrink-0 text-success" aria-hidden="true" />
      ) : (
        <CloudUpload className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
      {onDevice
        ? "Runs on your device. Never uploaded."
        : tool.slug === "share-link"
          ? "Uses our server. Deleted when the link stops working."
          : "Uses our server. Deleted after 1 hour."}
    </p>
  )
}

/**
 * Help, folded away under the work area: open only what you need (one level of hiding). Three native
 * <details> in a ruled grid (three columns from 1024px). They open smoothly like the FAQ (`faq` in
 * globals.css) and their text fades in (`tm-help`).
 */
function Help({ tool }: { tool: Tool }) {
  const onDevice = tool.runsOn === "browser"
  const sharing = tool.slug === "share-link"
  const items = [
    {
      icon: ListChecks,
      title: "How to use",
      body: (
        <ol className="list-decimal space-y-1.5 pl-5">
          {howToSteps(tool).map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ),
    },
    {
      icon: onDevice ? Lock : CloudUpload,
      title: "Where your file goes",
      body: (
        <>
          <p>
            {onDevice
              ? "This tool runs inside your browser. Nothing is uploaded, so not even we can see your file."
              : sharing
                ? "Your file is kept on our server only until the link stops working (up to 7 days, or after one download), then deleted. Anyone with the link can download it."
                : "This tool needs our server. Your file is sent over a secure connection, used only for this job and deleted on its own after 1 hour."}
          </p>
          {tool.input === "files" && (
            <p className="type-figures mt-2">
              Limit: {maxFileSizeMB(tool)} MB per file
              {hasPageLimit(tool) && `, ${SERVER_PAGE_LIMIT} pages`}.{!onDevice && ` Free: ${DAILY_SERVER_JOBS} server jobs a day.`}
            </p>
          )}
        </>
      ),
    },
    { icon: Lightbulb, title: "A real-life example", body: <p>{tool.example}.</p> },
  ]
  return (
    <div className="hairline-grid mt-6 lg:grid-cols-3">
      {items.map(({ icon: Icon, title, body }) => (
        <details key={title} className="faq tm-help group bg-card">
          <summary className="type-label flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-4 py-3 transition-colors duration-[var(--dur-2)] hover:bg-hover [&::-webkit-details-marker]:hidden">
            <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="flex-1">{title}</span>
            <ChevronDown
              className="size-4 text-muted-foreground motion-safe:transition-transform motion-safe:duration-[var(--dur-3)] group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="tm-help-body px-4 pb-4 text-[0.9375rem] leading-relaxed text-muted-foreground">{body}</div>
        </details>
      ))}
    </div>
  )
}

/** While the tool streams in: the compact header, the step bar and a 280px tray, at their real sizes */
function ToolPageSkeleton() {
  const block = "tm-skeleton rounded-xs"
  return (
    <div role="status" aria-busy="true" aria-label="Loading tool">
      <div className="container-page max-w-5xl pt-3 pb-5 sm:pt-6 sm:pb-7">
        <div className="flex min-h-11 items-center">
          <div className={cn(block, "h-4 w-40")} />
        </div>
        <div className="mt-2 flex items-center gap-4 sm:mt-4 sm:gap-5">
          <div className={cn(block, "size-11 shrink-0 sm:size-14")} />
          <div className="flex-1 space-y-3">
            <div className={cn(block, "h-8 w-64 max-w-full sm:h-10")} />
            <div className={cn(block, "h-5 w-full max-w-xl max-sm:hidden")} />
          </div>
        </div>
        <div className={cn(block, "mt-3 h-5 w-full sm:hidden")} />
      </div>
      <div className="container-page max-w-5xl space-y-4 pb-14">
        <div className="flex min-h-11 items-center">
          <div className={cn(block, "h-5 w-full max-w-md")} />
        </div>
        <div className="rounded-2xl border bg-card p-4 sm:p-6">
          <div className={cn(block, "h-60 rounded-xl sm:h-[280px]")} />
        </div>
      </div>
    </div>
  )
}

function howToSteps(tool: Tool) {
  const first =
    tool.input === "text"
      ? "Type or paste your text into the box."
      : tool.input === "record"
        ? "Choose what to record: your screen or your voice."
        : `Choose your ${fileNoun(tool)}, or drop ${tool.multiple ? "them" : "it"} on the page.`
  const last =
    tool.input === "record" ? "Stop when you're done and download the recording." : `Press "${tool.actionLabel}" and download the result.`
  return [first, tool.step, last]
}
