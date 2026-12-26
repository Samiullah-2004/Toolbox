import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TruckBorder } from "@/components/brand/truck-border"
import { Magnetic } from "@/components/motion/magnetic"
import { TheBox } from "@/components/landing/the-box"
import { HeroAurora } from "@/components/landing/hero-aurora"
import { HeroExit } from "@/components/landing/hero-exit"
import { HeroRotator } from "@/components/landing/hero-rotator"
import { tools } from "@/lib/tools"

const onDevice = tools.filter((t) => t.runsOn === "browser").length

/** One word that rises out of its slot; `index` staggers the words */
function Word({ children, index }: { children: string; index: number }) {
  return (
    <span className="inline-block overflow-hidden pb-[0.06em] align-bottom">
      <span className="word-rise" style={{ "--delay": `${80 + index * 90}ms` } as React.CSSProperties}>
        {children}
      </span>
    </span>
  )
}

/**
 * The first screen. Left: what Toolbox is, in a poster headline and one sentence, and the one main
 * action. Right (below on phones): the Box, a file you can push through the toolbox yourself.
 * Under the headline a line shows the jobs one by one; a slow aurora glows behind it all, and the
 * whole hero drifts up and fades as the page scrolls on. In calm mode the line only cross-fades and
 * the rest stays still.
 */
export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      <HeroAurora />
      <HeroExit className="container-page grid items-center gap-12 pt-12 pb-16 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pt-20 lg:pb-24">
        <div>
          <h1 id="hero-title" className="display text-[clamp(3.4rem,19vw,6rem)] leading-[0.9] sm:text-8xl lg:text-[clamp(5.5rem,8vw,8.25rem)]">
            <span className="block">
              <Word index={0}>Fix</Word> <Word index={1}>any</Word>
            </span>
            <span className="block">
              <Word index={2}>file.</Word>
            </span>
          </h1>

          <HeroRotator className="rise title mt-5 text-[clamp(1.3rem,5.6vw,2.25rem)] [--delay:430ms]" />

          <p className="rise mt-4 max-w-lg text-lg leading-relaxed text-muted-foreground sm:text-xl [--delay:520ms]">
            Merge PDFs, shrink videos, cut out photos and copy text from scans. {tools.length} free tools, no sign-up, and{" "}
            {onDevice} of them never upload your file.
          </p>

          <div className="rise mt-9 flex flex-col gap-4 sm:flex-row sm:items-center [--delay:620ms]">
            <Magnetic className="w-full sm:w-auto">
              <Button asChild size="xl" className="group w-full shadow-lg shadow-primary/25 sm:w-auto">
                <Link href="/tools" transitionTypes={["nav-forward"]}>
                  Choose your file type
                  <ArrowRight className="transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </Button>
            </Magnetic>
            <p className="text-sm text-muted-foreground [@media(pointer:coarse)]:hidden">or drop a file anywhere on this page</p>
          </div>
        </div>

        <div className="rise [--delay:300ms]">
          <TheBox />
        </div>
      </HeroExit>
      <TruckBorder id="hero" className="h-4" />
    </section>
  )
}
