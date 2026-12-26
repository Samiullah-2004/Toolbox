import { Suspense, ViewTransition } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, ChevronDown, CloudUpload, Lightbulb, ListChecks, Lock } from "lucide-react"
import { cn } from "cn"
import { LiveMascot } from "@/components/brand/live-mascot"
import { ChainBar } from "@/components/tools/chain-bar"
import { RememberTool } from "@/components/tools/remember-tool"
import { StepBar } from "@/components/tools/step-bar"
import { ToolSessionProvider } from "@/components/tools/tool-session"
import { ToolCard } from "@/components/tools/tool-card"
import { ToolWorkspace } from "@/components/tools/tool-workspace"
import { PageTransition } from "@/components/motion/page-transition"
import { Stagger, StaggerItem } from "@/components/motion/reveal"
import { icons } from "@/lib/icons"
import { riseDelay } from "@/lib/motion"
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
 * Step 3 of the flow: do the job. A short header, the three steps, the work area at full width,
 * and the help folded away below it (progressive disclosure).
 */
async function ToolPageContent({ params }: { params: PageProps<"/tools/[slug]">["params"] }) {
  const { slug } = await params
  const tool = getTool(slug)
  if (!tool) notFound()
  const category = getCategory(tool.category)
  const Glyph = icons[tool.icon]
  const onDevice = tool.runsOn === "browser"

  return (
    <PageTransition>
      <RememberTool slug={tool.slug} />
      <section aria-labelledby="tool-title" className="container-page max-w-5xl pt-4 pb-6 sm:pt-6 sm:pb-8">
        <div
          className="relative overflow-hidden rounded-[2rem] p-5 text-[#0a0b1a] ring-1 ring-black/10 sm:p-8 dark:ring-0"
          style={{ background: `var(--fill-${category.id})` }}
        >
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <Link
              href={`/category/${category.id}`}
              transitionTypes={["nav-back"]}
              className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-[#0a0b1a]/10 pr-4 pl-3 transition-colors hover:bg-[#0a0b1a]/18"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              {category.name}
            </Link>
          </div>

          <div className="mt-6 flex items-start gap-4 sm:mt-8 sm:items-center sm:gap-6">
            <ViewTransition name={`tool-icon-${tool.slug}`} share="morph" default="none">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-[#0a0b1a] shadow-lg sm:size-20 sm:rounded-[1.4rem]">
                <Glyph aria-hidden="true" className="size-7 sm:size-10" style={{ color: `var(--fill-${category.id})` }} />
              </span>
            </ViewTransition>
            <div className="min-w-0">
              <h1 id="tool-title" className="title rise text-[clamp(2rem,8vw,4rem)] leading-[0.95]" style={riseDelay(40)}>
                {tool.name}
              </h1>
              <p className="rise mt-2 max-w-2xl text-base leading-snug font-medium text-[#0a0b1a]/80 sm:text-lg" style={riseDelay(90)}>
                {tool.description}
              </p>
            </div>
          </div>
          <p className="rise mt-5 inline-flex items-center gap-2 rounded-full bg-white/65 px-3.5 py-1.5 text-sm font-semibold" style={riseDelay(140)}>
            {onDevice ? <Lock className="size-4" aria-hidden="true" /> : <CloudUpload className="size-4" aria-hidden="true" />}
            {onDevice
              ? "Runs on your device. Your file is never uploaded."
              : tool.slug === "share-link"
                ? "Uses our server. Deleted when the link stops working."
                : "Uses our server. Your file is deleted after 1 hour."}
          </p>
        </div>
      </section>

      <ToolSessionProvider>
        <div className="container-page max-w-5xl space-y-4 pb-14">
          {!tool.live && (
            <div className="flex items-center gap-3 rounded-2xl border border-warning/30 bg-warning/10 p-3 pr-4 sm:gap-4">
              <LiveMascot mood="working" className="w-16 shrink-0 sm:w-20" label="Mistri at work" />
              <div>
                <p className="font-semibold">Mistri is still building this tool</p>
                <p className="text-sm text-muted-foreground">It arrives in Week {tool.week}. Please check back soon.</p>
              </div>
            </div>
          )}
          <ChainBar slug={tool.slug} />
          <div className="rise" style={riseDelay(160)}>
            <StepBar input={tool.input} />
          </div>
          <div className="rise" style={riseDelay(200)}>
            <ToolWorkspace slug={tool.slug} />
          </div>
          <Help tool={tool} />
        </div>
      </ToolSessionProvider>

      <section aria-labelledby="next-title" className="border-t">
        <div className="container-page max-w-5xl py-12 sm:py-16">
          <h2 id="next-title" className="title text-2xl sm:text-3xl">
            You might need next
          </h2>
          {/* the cards rise in one after another as they scroll into view (calm mode: they fade in) */}
          <Stagger as="ul" gap={90} className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {relatedTools(tool, 3).map((related) => (
              <StaggerItem as="li" key={related.slug}>
                <ToolCard tool={related} />
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>
    </PageTransition>
  )
}

/**
 * Help, folded away under the work area: open only what you need (one level of hiding). The sections
 * open smoothly like the FAQ (`faq` in globals.css) and their text fades up as they open (`tm-help`).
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
            <p className="mt-2">
              Limit: {maxFileSizeMB(tool)} MB per file
              {hasPageLimit(tool) && `, ${SERVER_PAGE_LIMIT} pages`}.{!onDevice && ` Free: ${DAILY_SERVER_JOBS} server jobs a day.`}
            </p>
          )}
        </>
      ),
    },
    { icon: Lightbulb, title: "Real-life example", body: <p>{tool.example}.</p> },
  ]
  return (
    <div className="grid gap-3 pt-2 lg:grid-cols-3">
      {items.map(({ icon: Icon, title, body }) => (
        <details key={title} className="faq tm-help group rounded-[1.25rem] border bg-card transition-colors open:bg-muted/40">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="flex-1">{title}</span>
            <ChevronDown className="size-4 text-muted-foreground transition-transform duration-300 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="tm-help-body px-4 pb-4 text-sm leading-relaxed text-muted-foreground">{body}</div>
        </details>
      ))}
    </div>
  )
}

function ToolPageSkeleton() {
  // a band of light sweeps across the placeholders (calm mode: they gently pulse)
  const block = "tm-skeleton rounded-lg"
  return (
    <div role="status" aria-busy="true" aria-label="Loading tool">
      <div className="container-page max-w-5xl pt-5 pb-6 sm:pt-8 sm:pb-8">
        <div className={cn(block, "h-4 w-72")} />
        <div className="mt-7 flex items-center gap-5">
          <div className={cn(block, "size-14 rounded-2xl")} />
          <div className="flex-1 space-y-3">
            <div className={cn(block, "h-10 w-72 max-w-full")} />
            <div className={cn(block, "h-5 w-full max-w-xl")} />
          </div>
        </div>
      </div>
      <div className="container-page max-w-5xl space-y-4 pb-14">
        <div className={cn(block, "h-7 w-full max-w-md")} />
        <div className={cn(block, "h-96 rounded-3xl")} />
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
