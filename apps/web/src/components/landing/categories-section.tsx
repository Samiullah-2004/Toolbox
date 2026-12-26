import { CategoryGrid } from "@/components/categories/category-grid"
import { SectionTitle } from "@/components/landing/section-title"

/** The six kinds of file, the same tiles as the categories page, so the next page is already familiar */
export function CategoriesSection() {
  return (
    <section aria-labelledby="kinds-title" className="py-20 sm:py-24">
      <div className="container-page">
        <SectionTitle id="kinds-title" title="Six kinds of file. One of them is yours." urdu="کاغذ، فلم، آواز، تصویر، بول، اوزار" />
        <div className="mt-10 sm:mt-12">
          <CategoryGrid headingLevel="h3" />
        </div>
      </div>
    </section>
  )
}
