import { cn } from "cn"

/** The heading of a landing section: a small label, a big uppercase title and one line under it */
export function SectionTitle({
  eyebrow,
  title,
  accent,
  description,
  align = "center",
  id,
  className,
}: {
  eyebrow: string
  title: string
  /** the last words of the title, in the accent colour */
  accent?: string
  description?: React.ReactNode
  align?: "center" | "left"
  /** id of the h2, for aria-labelledby on the section */
  id?: string
  className?: string
}) {
  return (
    <div className={cn(align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-2xl", className)}>
      <p className="eyebrow text-primary">{eyebrow}</p>
      <h2 id={id} className="display mt-4 text-4xl sm:text-5xl lg:text-6xl">
        {title}
        {accent && (
          <>
            {" "}
            <span className="text-glow">{accent}</span>
          </>
        )}
      </h2>
      {description && <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">{description}</p>}
    </div>
  )
}
