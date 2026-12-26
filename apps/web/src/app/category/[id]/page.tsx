import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { cn } from "cn"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { SpotlightGroup } from "@/components/motion/spotlight-group"
import { ToolCard } from "@/components/tools/tool-card"
import { ToolIcon } from "@/components/tools/tool-icon"
import { categoryStyles } from "@/lib/category-styles"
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

/** Step 2 of the flow: only this category's tools, nothing above them but a short title */
async function CategoryContent({ params }: { params: PageProps<"/category/[id]">["params"] }) {
  const { id } = await params
  if (!isCategoryId(id)) notFound()
  const category = getCategory(id)
  const styles = categoryStyles[id]
  const list = toolsInCategory(id)

  return (
    <>
      <section className="relative isolate overflow-hidden">
        <div aria-hidden="true" className={cn("absolute inset-x-0 top-0 -z-10 h-80 opacity-80 [mask-image:linear-gradient(to_bottom,black,transparent)]", styles.soft)} />
        <div className="container-page pt-6 pb-8 sm:pt-8 sm:pb-12">
          <div className="flex items-center justify-between gap-4">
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
                  <BreadcrumbPage>{category.name}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            {/* on phones the trail is just the way back */}
            <Link
              href="/tools"
              className="rise inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:hidden"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              All categories
            </Link>
          </div>

          <div className="rise mt-8 flex flex-col gap-5 sm:mt-10 sm:flex-row sm:items-center sm:gap-7" style={riseDelay(60)}>
            <ToolIcon icon={category.icon} category={id} size="lg" className="size-16 rounded-2xl sm:size-20 [&_svg]:size-8 sm:[&_svg]:size-10" />
            <div className="min-w-0">
              <p className={cn("eyebrow", styles.text)}>
                {list.length} free tools · {category.localName}
              </p>
              <h1 className="display mt-3 text-4xl sm:text-6xl">{category.name}</h1>
              <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{category.description}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="container-page pb-20 sm:pb-24">
        <h2 className="sr-only">Pick a tool</h2>
        <SpotlightGroup>
          <ul className="grid gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((tool, i) => (
              <li key={tool.slug} className="rise" style={riseDelay(140 + i * 50)}>
                <ToolCard tool={tool} />
              </li>
            ))}
          </ul>
        </SpotlightGroup>

        <nav aria-labelledby="other-title" className="mt-16 border-t pt-8">
          <h2 id="other-title" className="eyebrow text-muted-foreground">
            Other categories
          </h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {categories
              .filter((c) => c.id !== id)
              .map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/category/${c.id}`}
                    className="group flex min-h-11 items-center gap-2 rounded-full border bg-card py-1 pr-4 pl-1.5 text-sm font-medium transition-[translate,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary/50 active:translate-y-0"
                  >
                    <ToolIcon icon={c.icon} category={c.id} size="sm" className="rounded-full" />
                    {c.name}
                  </Link>
                </li>
              ))}
          </ul>
        </nav>
      </div>
    </>
  )
}

function CategorySkeleton() {
  const block = "animate-pulse rounded-lg bg-muted"
  return (
    <div role="status" aria-busy="true" aria-label="Loading tools">
      <div className="container-page pt-6 pb-8 sm:pt-8 sm:pb-12">
        <div className={cn(block, "h-4 w-56")} />
        <div className="mt-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
          <div className={cn(block, "size-20 rounded-2xl")} />
          <div className="flex-1 space-y-3">
            <div className={cn(block, "h-4 w-40")} />
            <div className={cn(block, "h-12 w-80 max-w-full")} />
            <div className={cn(block, "h-5 w-full max-w-xl")} />
          </div>
        </div>
      </div>
      <div className="container-page grid gap-4 pb-20 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={cn(block, "h-32 rounded-2xl")} />
        ))}
      </div>
    </div>
  )
}
