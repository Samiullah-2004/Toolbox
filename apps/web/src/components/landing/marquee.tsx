"use client"

import { useState } from "react"
import { Pause, Play } from "lucide-react"
import { tools } from "@/lib/tools"

const names = tools.map((t) => t.name)

/**
 * A slow, endless row of tool names: a quick sense of how much is in the box. It pauses on hover,
 * keyboard focus and with the Pause button (WCAG 2.2.2), and stands still for reduced motion.
 * The names are not links, because moving targets are hard to hit.
 */
export function Marquee() {
  const [paused, setPaused] = useState(false)
  return (
    <section aria-label="All the tools in Toolbox" className="marquee relative border-y bg-card/40 py-5" data-paused={paused || undefined}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]">
          {/* the list twice, so it can loop without a gap; screen readers hear it once */}
          <ul className="marquee-track flex w-max items-center motion-reduce:w-full motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-2">
            {[...names, ...names].map((name, i) => (
              <li
                key={i}
                aria-hidden={i >= names.length || undefined}
                className={`eyebrow flex shrink-0 items-center gap-6 px-6 text-sm text-muted-foreground ${i >= names.length ? "motion-reduce:hidden" : ""}`}
              >
                <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                {name}
              </li>
            ))}
          </ul>
        </div>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Play the moving list" : "Pause the moving list"}
          aria-pressed={paused}
          className="mr-3 flex size-9 shrink-0 items-center justify-center rounded-full border bg-background text-muted-foreground transition-colors hover:text-foreground motion-reduce:hidden sm:mr-6"
        >
          {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
        </button>
      </div>
    </section>
  )
}
