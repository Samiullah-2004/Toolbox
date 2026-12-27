import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { HeroFileButton, HeroStage } from "@/components/three/hero-stage"
import { tools } from "@/lib/tools"
import { cn } from "@/lib/utils"

const onDevice = tools.filter((t) => t.runsOn === "browser").length

/**
 * The H1's line mask (≥1024px, full motion only): each line rises out of its own clip box once, on
 * first paint, by transform alone. It is plain CSS, so the words are never hidden waiting for script,
 * and calm (or a narrow screen) shows the finished line.
 */
const h1Css = `
@media (width >= 64rem) {
  [data-motion="full"] .hero-line { display: block; overflow-y: clip; padding-block: 0.06em 0.14em; margin-block: -0.06em -0.14em; }
  [data-motion="full"] .hero-line > span { display: block; animation: hero-line-in 600ms var(--ease-enter) both; }
  [data-motion="full"] .hero-line + .hero-line > span { animation-delay: 60ms; }
}
@keyframes hero-line-in { from { transform: translateY(105%); } to { transform: none; } }
[data-motion="calm"] .hero-line > span { animation: none; }
`

/**
 * The first screen, a dark studio band in both themes. Left: the promise in two lines, one sentence,
 * the two ways in. Right (below on phones and tablets): an example file drawn as an exploded view,
 * live in WebGL where the device allows it, a rendered still everywhere else.
 */
export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="dark studio relative overflow-x-clip text-foreground lg:flex lg:min-h-[clamp(640px,calc(100svh-69px),960px)] lg:items-center"
    >
      <style href="toolbox-hero-h1" precedence="default">
        {h1Css}
      </style>
      <div className="container-page grid-page w-full items-center gap-y-10 pt-10 pb-14 sm:pt-14 lg:py-16">
        <div className="col-span-4 sm:col-span-8 lg:col-span-5">
          <h1 id="hero-title" className="type-display lg:whitespace-nowrap">
            <span className="hero-line block">
              <span className="block">Take any</span>
            </span>
            <span className="hero-line block">
              <span className="block">file apart.</span>
            </span>
          </h1>
          <p className="type-lead mt-6 text-muted-foreground">
            Then put it back the way you need it: smaller, joined, cut down or converted. {tools.length} free tools for PDFs,
            video, audio, images and speech, and {onDevice} of them never upload your file.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/tools"
              transitionTypes={["nav-forward"]}
              className={cn(buttonVariants({ size: "xl" }), "group h-14 w-full sm:w-auto")}
            >
              Choose your file type
              <ArrowRight aria-hidden="true" className="motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:translate-x-0.5" />
            </Link>
            <HeroFileButton className="w-full sm:w-auto" />
          </div>
          <p className="type-small mt-4 hidden text-muted-foreground [@media(pointer:fine)]:block">
            Or drop a file anywhere on this page. Nothing is uploaded.
          </p>
        </div>

        {/* the stage bleeds to the right edge of the window on wide screens */}
        <div className="col-span-4 min-w-0 sm:col-span-8 lg:col-span-7 lg:mr-[calc(-2rem-max(0px,(100vw-80rem)/2))] lg:pr-8 lg:pl-6">
          <HeroStage />
        </div>
      </div>
    </section>
  )
}
