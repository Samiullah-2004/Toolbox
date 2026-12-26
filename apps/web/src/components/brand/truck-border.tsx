import { cn } from "cn"

/** A row of truck-art bunting flags. `id` must be unique on the page. */
export function TruckBorder({ id, className }: { id: string; className?: string }) {
  const patternId = `bunting-${id}`
  return (
    <svg aria-hidden="true" className={cn("block h-3 w-full", className)}>
      <defs>
        <pattern id={patternId} width="108" height="12" patternUnits="userSpaceOnUse">
          {["--fill-pdf", "--marigold", "--fill-audio", "--fill-speech", "--fill-video", "--fill-image"].map((paint, i) => (
            <polygon key={paint} points={`${i * 18},0 ${i * 18 + 18},0 ${i * 18 + 9},12`} fill={`var(${paint})`} />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="12" fill={`url(#${patternId})`} />
    </svg>
  )
}
