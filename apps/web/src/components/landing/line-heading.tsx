import { cn } from "cn"

/**
 * A section heading whose lines slide up into place as they scroll into view (the lm-line utility in
 * globals.css: pure CSS, full motion only, never hidden where it is unsupported). Each entry of
 * `lines` is one line on wide screens; on a phone a line may still wrap inside its own clip.
 */
export function LineHeading({
  id,
  lines,
  as: Tag = "h2",
  look = "h2",
  className,
}: {
  id?: string
  lines: string[]
  as?: "h1" | "h2"
  /** the type style: a section heading, or the larger page-heading size */
  look?: "h1" | "h2"
  className?: string
}) {
  return (
    <Tag id={id} className={cn(look === "h1" ? "type-h1" : "type-h2", "text-balance", className)}>
      {lines.map((line) => (
        <span key={line} className="lm-line">
          <span>{line}</span>
        </span>
      ))}
    </Tag>
  )
}
