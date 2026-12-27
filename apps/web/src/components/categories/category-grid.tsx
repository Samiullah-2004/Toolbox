import { ViewTransition, type CSSProperties } from "react"
import Link from "next/link"
import { MiniStack } from "@/components/stack/mini-stack"
import { categoryStacks } from "@/components/stack/specs"
import { shortCountLine } from "@/components/categories/category-counts"
import { StaggerRow } from "@/components/categories/row-stagger"
import { categories, type CategoryId } from "@/lib/tools"

/** What each kind of file is made of: the line under its name */
export const categoryHolds: Record<CategoryId, string> = {
  pdf: "Pages, scans, forms and signatures",
  video: "Pictures, sound and subtitles",
  audio: "Voices, music and background noise",
  image: "Photos, people and backgrounds",
  speech: "Spoken words, transcripts and subtitles",
  utility: "Screens, links and QR codes",
}

/**
 * The six kinds of file as a ruled table: three by two on a laptop, two by three on a tablet, one
 * row each on a phone. Each cell is one link: a closed stack standing on the category's solid colour,
 * which opens on hover or focus (full motion). The stack morphs into the category page's
 * header drawing (view transition "category-<id>").
 */
export function CategoryGrid({ headingLevel = "h2" }: { headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel
  return (
    <ul className="hairline-grid sm:grid-cols-2 lg:grid-cols-3">
      {categories.map((category, index) => (
        <StaggerRow key={category.id} index={index} className="flex">
          <Link
            href={`/category/${category.id}`}
            transitionTypes={["nav-forward"]}
            className="group/stack flex min-h-28 w-full items-center gap-4 bg-background pr-4 transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:bg-hover focus-visible:bg-hover sm:flex-col sm:items-stretch sm:gap-0 sm:p-0"
          >
            <ViewTransition name={`category-${category.id}`} share="morph" default="none">
              <div
                className="stk-on-fill flex w-28 shrink-0 items-center justify-center self-stretch sm:h-64 sm:w-full"
                style={{ "--ground": `var(--fill-${category.id})`, backgroundColor: `var(--fill-${category.id})` } as CSSProperties}
              >
                <MiniStack spec={categoryStacks[category.id]} size={72} className="sm:hidden" />
                <MiniStack spec={categoryStacks[category.id]} size={220} className="hidden sm:block" />
              </div>
            </ViewTransition>
            <div className="min-w-0 py-3 sm:p-6">
              <Heading className="type-h3">{category.name}</Heading>
              <p className="type-small mt-1 text-muted-foreground">{categoryHolds[category.id]}</p>
              <p className="type-figures mt-2 text-ink-3 sm:mt-3">{shortCountLine(category.id)}</p>
            </div>
          </Link>
        </StaggerRow>
      ))}
    </ul>
  )
}
