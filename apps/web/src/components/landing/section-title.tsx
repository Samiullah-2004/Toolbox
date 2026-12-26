import { cn } from "cn"
import { Reveal, RevealTitle } from "@/components/motion/reveal"

/**
 * The heading of a landing section: a big sentence-case title that rises out of a mask, and one line
 * under it. No small label above it: the heading says enough. `urdu` adds the same idea in Nastaliq.
 */
export function SectionTitle({
  title,
  description,
  urdu,
  align = "left",
  id,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  urdu?: string
  align?: "center" | "left"
  /** id of the h2, for aria-labelledby on the section */
  id?: string
  className?: string
}) {
  return (
    <div className={cn(align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-2xl", className)}>
      <RevealTitle id={id} className="title text-[clamp(2.5rem,7vw,4.5rem)] leading-[0.95]">
        {title}
      </RevealTitle>
      {urdu && (
        <Reveal delay={120}>
          <p lang="ur" dir="rtl" className={cn("urdu mt-2 text-2xl text-muted-foreground", align === "center" ? "text-center" : "text-left")}>
            {urdu}
          </p>
        </Reveal>
      )}
      {description && (
        <Reveal delay={160}>
          <p className={cn("mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground", align === "center" && "mx-auto")}>{description}</p>
        </Reveal>
      )}
    </div>
  )
}
