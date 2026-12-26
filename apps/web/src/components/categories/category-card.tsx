import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { cn } from "cn"
import { categoryStyles } from "@/lib/category-styles"
import { icons } from "@/lib/icons"
import { toolsInCategory, type Category } from "@/lib/tools"

/** What to show under each category name: three things you can do, in plain words */
const examples: Record<Category["id"], string> = {
  pdf: "Merge, compress, sign, read Urdu scans",
  video: "Convert, shrink for WhatsApp, trim, make GIFs",
  audio: "Video to MP3, cut, voice notes, remove noise",
  image: "HEIC to JPG, compress, resize, passport photos",
  speech: "Speech to text, subtitles, text to speech",
  utility: "Record your screen, share links, QR codes",
}

/** One big choice on the categories page. The whole card is the link; the arrow is always visible. */
export function CategoryCard({ category, className }: { category: Category; className?: string }) {
  const styles = categoryStyles[category.id]
  const Icon = icons[category.icon]
  const count = toolsInCategory(category.id).length
  return (
    <Link
      href={`/category/${category.id}`}
      style={{ "--spot-color": `var(--cat-${category.id})` } as React.CSSProperties}
      className={cn(
        "spotlight group flex h-full flex-col overflow-hidden rounded-3xl border bg-card p-6 transition-[translate,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] sm:p-7",
        "hover:-translate-y-1 hover:shadow-2xl active:translate-y-0 active:scale-[0.99]",
        styles.hoverBorder,
        styles.glow,
        className
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <span className={cn("flex size-16 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-105", styles.tile)}>
          <Icon className="size-8" aria-hidden="true" />
        </span>
        <span className="eyebrow rounded-full border px-2.5 py-1 text-[0.65rem] text-muted-foreground">
          {count} {count === 1 ? "tool" : "tools"}
        </span>
      </div>
      <h2 className="mt-8 font-heading text-2xl font-extrabold sm:text-3xl">{category.name}</h2>
      <p className="mt-2 flex-1 leading-relaxed text-muted-foreground">{examples[category.id]}</p>
      <span className={cn("mt-6 inline-flex items-center gap-2 text-sm font-semibold", styles.text)}>
        Open
        <span className="flex size-8 items-center justify-center rounded-full bg-muted transition-transform duration-300 group-hover:translate-x-1">
          <ArrowRight className="size-4" aria-hidden="true" />
        </span>
      </span>
    </Link>
  )
}
