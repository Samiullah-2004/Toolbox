import Link from "next/link"
import { ArrowDown, ArrowRight, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CountUp } from "@/components/motion/count-up"
import { Magnetic } from "@/components/motion/magnetic"
import { categories, tools } from "@/lib/tools"

const onDevice = tools.filter((t) => t.runsOn === "browser").length

const stats = [
  { value: tools.length, label: "Free tools" },
  { value: onDevice, label: "Never upload your file" },
  { value: categories.length, label: "Categories" },
  { value: 0, label: "Sign-ups needed" },
]

const pills = ["No watermark", "Works on any phone", "Urdu and English"]

/** One word that rises out of its slot; `index` staggers the words */
function Word({ children, index, className }: { children: string; index: number; className?: string }) {
  return (
    <span className="inline-block overflow-hidden pb-[0.08em] align-bottom">
      <span className={`word-rise ${className ?? ""}`} style={{ "--delay": `${120 + index * 90}ms` } as React.CSSProperties}>
        {children}
      </span>
    </span>
  )
}

/**
 * The first screen: what Toolbox is in one line, one main button, and proof in numbers.
 * A Server Component; only the button's pull and the counters run in the browser.
 */
export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      {/* a warm glow behind the headline and a faint grid, both decoration only */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-[38rem] bg-[radial-gradient(60%_55%_at_50%_0%,color-mix(in_oklch,var(--primary)_22%,transparent),transparent_70%)]" />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-20 opacity-[0.35] [background-image:linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(70%_60%_at_50%_30%,black,transparent)]"
      />

      <div className="container-page flex flex-col items-center pt-16 pb-20 text-center sm:pt-24 sm:pb-28">
        <p className="rise inline-flex items-center gap-2 rounded-full border bg-card/60 px-4 py-1.5 backdrop-blur [--delay:0ms]">
          <span className="relative flex size-2" aria-hidden="true">
            <span className="absolute inline-flex size-full rounded-full bg-success opacity-60 motion-safe:animate-[live-ring_2.4s_cubic-bezier(0,0,0.2,1)_2]" />
            <span className="relative inline-flex size-2 rounded-full bg-success" />
          </span>
          <span className="eyebrow text-[0.7rem] text-muted-foreground">Free · No sign-up · Made in Pakistan</span>
        </p>

        <h1 id="hero-title" className="display mt-8 text-[2.75rem] sm:text-7xl lg:text-[6.5rem]">
          <span className="block">
            <Word index={0}>Fix</Word> <Word index={1}>any</Word> <Word index={2}>file.</Word>
          </span>
          <span className="block">
            <Word index={3} className="text-glow">
              In
            </Word>{" "}
            <Word index={4} className="text-glow">
              one
            </Word>{" "}
            <Word index={5} className="text-glow">
              box.
            </Word>
          </span>
        </h1>

        <p className="rise mt-7 max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl [--delay:650ms]">
          Merge PDFs, shrink videos, cut out photos and read Urdu scans. Free, right in your browser.
        </p>

        <div className="rise mt-9 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row [--delay:750ms]">
          <Magnetic className="w-full sm:w-auto">
            <Button asChild size="xl" className="group w-full shadow-lg shadow-primary/25 sm:w-auto">
              <Link href="/tools">
                Start now
                <ArrowRight className="transition-transform group-hover:translate-x-1" />
              </Link>
            </Button>
          </Magnetic>
          <Button asChild size="xl" variant="ghost" className="group w-full text-muted-foreground hover:text-foreground sm:w-auto">
            <a href="#demo">
              Watch it work
              <ArrowDown className="transition-transform group-hover:translate-y-0.5" />
            </a>
          </Button>
        </div>

        <dl className="rise mt-16 grid w-full max-w-3xl grid-cols-2 gap-y-8 sm:grid-cols-4 [--delay:900ms]">
          {stats.map((stat, i) => (
            // the label comes first for screen readers ("Free tools: 35"); the number shows on top
            <div key={stat.label} className={`flex flex-col-reverse items-center justify-end px-2 ${i > 0 ? "sm:border-l" : ""}`}>
              <dt className="eyebrow mt-2 text-[0.65rem] leading-snug text-muted-foreground">{stat.label}</dt>
              <dd className="display text-4xl text-foreground sm:text-5xl">
                <CountUp to={stat.value} />
              </dd>
            </div>
          ))}
        </dl>

        <ul className="rise mt-10 flex flex-wrap justify-center gap-2 [--delay:1000ms]">
          {pills.map((pill) => (
            <li key={pill} className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs text-muted-foreground">
              <Check className="size-3.5 text-success" aria-hidden="true" />
              {pill}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
