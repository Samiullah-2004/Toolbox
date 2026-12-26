import { Suspense, ViewTransition } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { CategoryTools } from "@/components/categories/category-tools"
import { SceneStage } from "@/components/categories/scene-stage"
import { CountUp } from "@/components/motion/count-up"
import { PageTransition } from "@/components/motion/page-transition"
import { Stagger, StaggerItem } from "@/components/motion/reveal"
import { Skeleton } from "@/components/tools/tool-skeleton"
import { icons } from "@/lib/icons"
import { riseDelay } from "@/lib/motion"
import { categories, getCategory, isCategoryId, toolsInCategory } from "@/lib/tools"

export function generateStaticParams() {
  return categories.map((category) => ({ id: category.id }))
}

export async function generateMetadata({ params }: PageProps<"/category/[id]">): Promise<Metadata> {
  const { id } = await params
  if (!isCategoryId(id)) return {}
  const category = getCategory(id)
  return { title: `${category.name} tools`, description: category.description }
}

export default function CategoryPage({ params }: PageProps<"/category/[id]">) {
  return (
    <main id="main" className="flex-1">
      <Suspense fallback={<CategorySkeleton />}>
        <CategoryContent params={params} />
      </Suspense>
    </main>
  )
}

/**
 * Step 2 of the flow. The category's tile from the last page grows into the poster at the top
 * (same paint, same name, same little scene), and its tools sit right under it.
 */
async function CategoryContent({ params }: { params: PageProps<"/category/[id]">["params"] }) {
  const { id } = await params
  if (!isCategoryId(id)) notFound()
  const category = getCategory(id)
  const list = toolsInCategory(id)
  const onDevice = list.filter((t) => t.runsOn === "browser").length

  return (
    <PageTransition>
      <div className="container-page pt-4 sm:pt-6">
        <ViewTransition name={`category-${id}`} share="morph" default="none">
          <section
            aria-labelledby="category-title"
            className="relative overflow-hidden rounded-[2rem] text-[#0a0b1a] ring-1 ring-black/10 dark:ring-0"
            style={{ background: `var(--fill-${id})` }}
          >
            <div className="grid gap-4 p-5 sm:p-8 lg:grid-cols-[1.25fr_1fr] lg:items-center lg:gap-8 lg:p-12">
              <div className="min-w-0">
                <div className="flex items-start justify-between gap-4">
                  <Link
                    href="/tools"
                    transitionTypes={["nav-back"]}
                    className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-[#0a0b1a]/10 pr-4 pl-3 text-sm font-semibold transition-colors hover:bg-[#0a0b1a]/18"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    All categories
                  </Link>
                </div>
                <h1 id="category-title" className="title rise mt-6 text-[clamp(2.75rem,11vw,6.25rem)] leading-[0.9] sm:mt-10" style={riseDelay(40)}>
                  {category.name}
                </h1>
                <p className="rise mt-4 max-w-xl text-lg leading-snug font-medium text-[#0a0b1a]/80 sm:text-xl" style={riseDelay(100)}>
                  {category.description}
                </p>
                <p className="rise mt-6 flex flex-wrap gap-2 text-sm font-semibold" style={riseDelay(160)}>
                  {/* pops in, and the number counts up (the real number is in the HTML) */}
                  <span className="chrome-chip-pop rounded-full bg-[#0a0b1a] px-3.5 py-1.5 text-white" style={riseDelay(320)}>
                    <span className="inline-block text-right tabular-nums" style={{ minWidth: `${String(list.length).length}ch` }}>
                      <CountUp to={list.length} />
                    </span>{" "}
                    free {list.length === 1 ? "tool" : "tools"}
                  </span>
                  {onDevice > 0 && (
                    <span className="rounded-full bg-white/65 px-3.5 py-1.5">
                      {onDevice === list.length ? "All work on your device" : `${onDevice} work on your device`}
                    </span>
                  )}
                </p>
              </div>
              <div className="relative">
                <SceneStage id={id} className="mx-auto h-36 w-full max-w-md sm:h-48 lg:mt-10 lg:h-64" />
              </div>
            </div>
          </section>
        </ViewTransition>
      </div>

      <div className="container-page pt-12 pb-16 sm:pt-16 sm:pb-20">
        <CategoryTools id={id} />

        <nav aria-labelledby="other-title" className="mt-20">
          <h2 id="other-title" className="title text-2xl sm:text-3xl">
            Something else?
          </h2>
          {/* the other five rise in one after another when they come into view */}
          <Stagger as="ul" gap={70} className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {categories
              .filter((c) => c.id !== id)
              .map((c) => {
                const Icon = icons[c.icon]
                return (
                  <StaggerItem as="li" key={c.id}>
                    <Link
                      href={`/category/${c.id}`}
                      className="pressable group flex h-full min-h-24 flex-col justify-between gap-4 rounded-[1.25rem] p-4 text-[#0a0b1a] ring-1 ring-black/10 transition-transform duration-300 ease-[var(--ease-out)] motion-safe:hover:-translate-y-1 dark:ring-0"
                      style={{ background: `var(--fill-${c.id})` }}
                    >
                      <Icon className="size-6 transition-transform duration-300 ease-[var(--ease-spring)] motion-safe:group-hover:-rotate-6 motion-safe:group-hover:scale-110" aria-hidden="true" />
                      <span className="title text-base leading-tight sm:text-lg">{c.name}</span>
                    </Link>
                  </StaggerItem>
                )
              })}
          </Stagger>
        </nav>
      </div>
    </PageTransition>
  )
}

/** While the category loads: a band of light sweeps over the blocks (calm mode: they gently pulse) */
function CategorySkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading tools">
      <div className="container-page pt-4 sm:pt-6">
        <Skeleton className="h-80 rounded-[2rem] sm:h-96" />
      </div>
      <div className="container-page grid gap-4 pt-12 pb-20 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-52 rounded-[1.4rem]" />
        ))}
      </div>
    </div>
  )
}
