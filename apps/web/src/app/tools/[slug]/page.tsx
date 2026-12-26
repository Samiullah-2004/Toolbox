import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, ChevronDown, CloudUpload, Lightbulb, ListChecks, Lock } from "lucide-react"
import { cn } from "cn"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { LiveMascot } from "@/components/brand/live-mascot"
import { ChainBar } from "@/components/tools/chain-bar"
import { RememberTool } from "@/components/tools/remember-tool"
import { StepBar } from "@/components/tools/step-bar"
import { ToolSessionProvider } from "@/components/tools/tool-session"
import { ToolCard } from "@/components/tools/tool-card"
import { ToolIcon } from "@/components/tools/tool-icon"
import { ToolWorkspace } from "@/components/tools/tool-workspace"
import { categoryStyles } from "@/lib/category-styles"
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
  const styles = categoryStyles[tool.category]
  const onDevice = tool.runsOn === "browser"

  return (
    <>
      <RememberTool slug={tool.slug} />
      <section className="relative isolate">
        <div aria-hidden="true" className={cn("absolute inset-x-0 top-0 -z-10 h-64 opacity-70 [mask-image:linear-gradient(to_bottom,black,transparent)]", styles.soft)} />
        <div className="container-page max-w-5xl pt-5 pb-6 sm:pt-8 sm:pb-8">
          <Breadcrumb className="rise hidden sm:block">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/">Home</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/tools">Categories</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={`/category/${category.id}`}>{category.name}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{tool.name}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          {/* on phones the trail is just the way back */}
          <Link
            href={`/category/${category.id}`}
            className="rise inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:hidden"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {category.name}
          </Link>

          <div className="rise mt-3 flex items-center gap-4 sm:mt-7 sm:gap-5" style={riseDelay(60)}>
            <ToolIcon icon={tool.icon} category={tool.category} size="lg" className="max-sm:size-12 max-sm:rounded-xl" />
            <div className="min-w-0">
              <h1 className="font-heading text-3xl font-extrabold sm:text-5xl">{tool.name}</h1>
              <p className="mt-1.5 text-base text-muted-foreground sm:text-lg">{tool.description}</p>
            </div>
          </div>
          <p className="rise mt-4 inline-flex items-center gap-2 text-sm text-muted-foreground" style={riseDelay(120)}>
            {onDevice ? <Lock className="size-4 text-success" aria-hidden="true" /> : <CloudUpload className="size-4 text-teal" aria-hidden="true" />}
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

      <section aria-labelledby="next-title" className="border-t bg-card/30">
        <div className="container-page max-w-5xl py-12 sm:py-16">
          <h2 id="next-title" className="eyebrow text-muted-foreground">
            You might need next
          </h2>
          <ul className="mt-5 grid gap-3 lg:grid-cols-3">
            {relatedTools(tool, 3).map((related) => (
              <li key={related.slug}>
                <ToolCard tool={related} />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}

/** Help, folded away under the work area: open only what you need (one level of hiding) */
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
        <details key={title} className="group rounded-2xl border bg-card">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="flex-1">{title}</span>
            <ChevronDown className="size-4 text-muted-foreground transition-transform duration-300 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground">{body}</div>
        </details>
      ))}
    </div>
  )
}

function ToolPageSkeleton() {
  const block = "animate-pulse rounded-lg bg-muted"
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
