import { CategoryTile } from "@/components/categories/category-tile"
import { categories, type CategoryId } from "@/lib/tools"

/**
 * The six categories as a poster wall, not six equal cards. PDF (the most used) is the big tile.
 * Phones: one column. Tablets: two. Laptops: a 12-column layout.
 *
 *   +-----------+--------+      lg
 *   |           | Video  |
 *   |   PDF     +--------+
 *   |           | Audio  |
 *   +-----+-----+--+-----+
 *   |Image|Speech  |Utils|
 *   +-----+--------+-----+
 */
const place: Record<CategoryId, string> = {
  pdf: "sm:col-span-2 lg:col-span-7 lg:row-span-2",
  video: "lg:col-span-5",
  audio: "lg:col-span-5",
  image: "lg:col-span-4",
  speech: "lg:col-span-4",
  utility: "sm:col-span-2 lg:col-span-4",
}

export function CategoryGrid({ headingLevel = "h2" }: { headingLevel?: "h2" | "h3" }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-12">
      {categories.map((category) => (
        <li key={category.id} className={place[category.id]}>
          <CategoryTile category={category} big={category.id === "pdf"} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  )
}
