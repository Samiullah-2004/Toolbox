import type { Metadata } from "next"
import { CategoryGrid } from "@/components/categories/category-grid"
import { RecentTools } from "@/components/categories/recent-tools"
import { SearchButton } from "@/components/categories/search-button"
import { PageTransition } from "@/components/motion/page-transition"
import { categories, tools } from "@/lib/tools"

export const metadata: Metadata = {
  title: "Choose a category",
  description: `${tools.length} free tools in ${categories.length} groups: PDF, video, audio, images, speech and utilities.`,
}

/** Step 2 of the flow: only the six kinds of file, one decision (Hick-Hyman law) */
export default function CategoriesPage() {
  return (
    <PageTransition>
      <main id="main" className="flex-1">
        <div className="container-page pt-10 pb-20 sm:pt-14 sm:pb-28">
          <h1 className="type-h1">What&apos;s your file?</h1>
          <p className="type-lead mt-4">Pick a type to see its tools, or search all {tools.length}.</p>
          <SearchButton className="mt-8" />

          <RecentTools />

          <div className="mt-10 sm:mt-12">
            <CategoryGrid />
          </div>
        </div>
      </main>
    </PageTransition>
  )
}
