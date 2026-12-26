import type { Metadata } from "next"
import { CategoryCard } from "@/components/categories/category-card"
import { RecentTools } from "@/components/categories/recent-tools"
import { SearchButton } from "@/components/categories/search-button"
import { SpotlightGroup } from "@/components/motion/spotlight-group"
import { riseDelay } from "@/lib/motion"
import { categories, tools } from "@/lib/tools"

export const metadata: Metadata = {
  title: "Choose a category",
  description: `${tools.length} free tools in ${categories.length} groups: PDF, video, audio, images, speech and utilities.`,
}

/** Step 2 of the flow: only the six categories, one decision (Hick-Hyman law) */
export default function CategoriesPage() {
  return (
    <main id="main" className="flex-1">
      <section className="relative isolate overflow-hidden">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-96 bg-[radial-gradient(50%_60%_at_50%_0%,color-mix(in_oklch,var(--primary)_14%,transparent),transparent_70%)]" />
        <div className="container-page pt-14 pb-20 sm:pt-20 sm:pb-28">
          <div className="mx-auto max-w-3xl text-center">
            <p className="rise eyebrow text-primary">
              {tools.length} free tools · {categories.length} kinds
            </p>
            <h1 className="rise display mt-4 text-5xl sm:text-6xl lg:text-7xl" style={riseDelay(60)}>
              What are you <span className="text-glow">working on?</span>
            </h1>
            <p className="rise mt-5 text-lg text-muted-foreground" style={riseDelay(120)}>
              Pick the kind of file. Next, you&apos;ll see only the tools for it.
            </p>
          </div>

          <RecentTools />

          <SpotlightGroup className="mx-auto mt-12 max-w-6xl">
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {categories.map((category, i) => (
                <li key={category.id} className="rise" style={riseDelay(180 + i * 60)}>
                  <CategoryCard category={category} />
                </li>
              ))}
            </ul>
          </SpotlightGroup>

          <div className="rise mt-10 flex justify-center" style={riseDelay(560)}>
            <SearchButton />
          </div>
        </div>
      </section>
    </main>
  )
}
