import { cn } from "cn"
import { Reveal, RevealTitle } from "@/components/motion/reveal"
import { BrushStroke } from "@/components/landing/brush-stroke"

/**
 * The heading of a landing section: a big sentence-case title that rises out of a mask, a marigold
 * brush stroke that paints itself under it, and one line under that. No small label above it: the
 * heading says enough.
 */
export function SectionTitle({
  title,
  description,
  align = "left",
  id,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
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
      <BrushStroke className={cn("mt-2", align === "center" && "mx-auto")} />
      {description && (
        <Reveal delay={160}>
          <p className={cn("mt-3 max-w-xl text-lg leading-relaxed text-muted-foreground", align === "center" && "mx-auto")}>{description}</p>
        </Reveal>
      )}
    </div>
  )
}
