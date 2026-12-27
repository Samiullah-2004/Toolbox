import { Suspense, type CSSProperties } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { cn } from "cn"
import { fullCountLine } from "@/components/categories/category-counts"
import { CategoryHeaderStack } from "@/components/categories/category-header-stack"
import { CategoryTools } from "@/components/categories/category-tools"
import { PageTransition } from "@/components/motion/page-transition"
import { MiniStack } from "@/components/stack/mini-stack"
import { categoryStacks } from "@/components/stack/specs"
import { Skeleton } from "@/components/tools/tool-skeleton"
import { categories, getCategory, isCategoryId, type CategoryId } from "@/lib/tools"

/** Each category's header band, the same solid colour as its tile on /tools (full class names, so Tailwind finds them) */
const band: Record<CategoryId, string> = {
  pdf: "bg-fill-pdf",
  video: "bg-fill-video",
  audio: "bg-fill-audio",
  image: "bg-fill-image",
  speech: "bg-fill-speech",
  utility: "bg-fill-utility",
}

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
 * Step 2 of the flow. The small stack from the last page grows into the header drawing (same file,
 * now pulled apart), and the category's tools sit right under it.
 */
async function CategoryContent({ params }: { params: PageProps<"/category/[id]">["params"] }) {
  const { id } = await params
  if (!isCategoryId(id)) notFound()
  const category = getCategory(id)
  const others = categories.filter((c) => c.id !== id)

  return (
    <PageTransition>
      <section
        aria-labelledby="category-title"
        className={cn("stk-on-fill overflow-x-clip", band[id])}
        style={{ "--ground": `var(--fill-${id})` } as CSSProperties}
      >
        <div className="container-page grid gap-8 pt-[clamp(4rem,2.5rem+5vw,8rem)] pb-12 sm:pb-16 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="min-w-0 lg:col-span-6">
            <Link
              href="/tools"
              transitionTypes={["nav-back"]}
              className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-sm px-2 type-label text-muted-foreground transition-colors duration-[var(--dur-2)] hover:text-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              All file types
            </Link>
            <h1 id="category-title" className="type-h1 mt-6 text-balance sm:mt-8">
              {category.name}
            </h1>
            <p className="type-lead mt-4">{category.description}</p>
            <p className="type-figures-lg mt-6 text-muted-foreground">{fullCountLine(id)}</p>
          </div>
          <div className="min-w-0 lg:col-span-6">
            <CategoryHeaderStack id={id} className="mx-auto max-w-[16.75rem] lg:max-w-none" />
          </div>
        </div>
      </section>

      <div className="container-page pt-10 pb-16 sm:pt-12 sm:pb-20">
        <CategoryTools id={id} />

        <nav aria-labelledby="other-title" className="mt-16 sm:mt-20">
          <h2 id="other-title" className="type-h3">
            Other file types
          </h2>
          <ul className="hairline-grid mt-5 grid-cols-2 sm:grid-cols-5">
            {others.map((c) => (
              <li key={c.id} className="flex last:col-span-2 sm:last:col-span-1">
                <Link
                  href={`/category/${c.id}`}
                  transitionTypes={["nav-forward"]}
                  className="group/stack flex min-h-11 w-full flex-col items-start gap-3 bg-background p-3 type-label transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:bg-hover focus-visible:bg-hover sm:p-4"
                >
                  <MiniStack spec={categoryStacks[c.id]} size={48} className="shrink-0" />
                  <span className="min-w-0">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </PageTransition>
  )
}

/** While the category loads: the same band, header and ruled rows, as quiet blocks */
function CategorySkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading tools">
      <div className="bg-muted">
        <div className="container-page grid gap-8 pt-[clamp(4rem,2.5rem+5vw,8rem)] pb-12 sm:pb-16 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="lg:col-span-6">
            <Skeleton className="h-6 w-32 rounded-sm" />
            <Skeleton className="mt-8 h-14 w-4/5 rounded-sm sm:h-18" />
            <Skeleton className="mt-5 h-6 w-full max-w-md rounded-sm" />
            <Skeleton className="mt-2 h-6 w-3/5 max-w-sm rounded-sm" />
            <Skeleton className="mt-7 h-5 w-64 max-w-full rounded-sm" />
          </div>
          <Skeleton className="mx-auto aspect-[4/3] w-full max-w-[16.75rem] rounded-md lg:col-span-6 lg:max-w-none" />
        </div>
      </div>
      <div className="container-page pt-10 pb-20 sm:pt-12">
        <Skeleton className="h-13 w-full max-w-md rounded-md" />
        <div className="hairline-grid mt-6 lg:grid-cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="p-5 sm:p-6">
              <Skeleton className="h-36 rounded-sm" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
