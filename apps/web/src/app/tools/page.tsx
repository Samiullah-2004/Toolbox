import { PageTransition } from "@/components/motion/page-transition"
import type { Metadata } from "next"
import { CategoryGrid } from "@/components/categories/category-grid"
import { RecentTools } from "@/components/categories/recent-tools"
import { SearchButton } from "@/components/categories/search-button"
import { Magnetic } from "@/components/motion/magnetic"
import { RisingWords } from "@/components/motion/rising-words"
import { categories, tools } from "@/lib/tools"

export const metadata: Metadata = {
  title: "Choose a category",
  description: `${tools.length} free tools in ${categories.length} groups: PDF, video, audio, images, speech and utilities.`,
}

/** Step 2 of the flow: only the six categories, one decision (Hick-Hyman law) */
export default function CategoriesPage() {
  return (
    <PageTransition>
      <main id="main" className="flex-1">
        <section className="container-page pt-10 pb-20 sm:pt-14 sm:pb-28">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="title text-[clamp(2.75rem,10vw,5.5rem)] leading-[0.92]">
                <RisingWords text="What's your file?" delay={40} gap={90} />
              </h1>
              <p className="rise mt-4 max-w-md text-lg text-muted-foreground [--delay:220ms]">
                Pick the kind of file. Next you&apos;ll see only the tools for it.
              </p>
            </div>
            <div className="rise [--delay:280ms]">
              {/* leans towards the mouse; the magnifier looks around on hover (styles/motion-chrome.css) */}
              <Magnetic className="chrome-search-cta w-fit">
                <SearchButton />
              </Magnetic>
            </div>
          </div>

          <RecentTools />

          <div className="rise mt-8 sm:mt-10 [--delay:160ms]">
            <CategoryGrid />
          </div>
        </section>
      </main>
    </PageTransition>
  )
}
