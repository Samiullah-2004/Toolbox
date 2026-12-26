import Link from "next/link"
import { ArrowLeft, LayoutGrid } from "lucide-react"
import { Button } from "@/components/ui/button"
import { LiveMascot } from "@/components/brand/live-mascot"
import { PageTransition } from "@/components/motion/page-transition"
import { riseDelay } from "@/lib/motion"

/** The three digits drop in one by one, tilted, and land straight; the middle 0 then wobbles (styles/motion-chrome.css) */
const digits = [
  { digit: "4", tilt: "-15deg", className: "chrome-digit" },
  { digit: "0", tilt: "12deg", className: "chrome-digit chrome-digit-wobble" },
  { digit: "4", tilt: "15deg", className: "chrome-digit" },
]

export default function NotFound() {
  return (
    <PageTransition>
      <main id="main" className="flex flex-1 items-center">
        <div className="container-page flex flex-col items-center py-16 text-center sm:py-24">
          <div className="rise">
            {/* Mistri looks around for the missing page, following your mouse */}
            <LiveMascot mood="oops" className="w-48 animate-float sm:w-60" />
          </div>
          <p className="display mt-4 text-[clamp(5rem,24vw,10rem)] leading-[0.85]">
            <span className="sr-only">Error 404</span>
            <span aria-hidden="true">
              {digits.map(({ digit, tilt, className }, index) => (
                <span
                  key={index}
                  className={className}
                  style={{ "--delay": `${120 + index * 140}ms`, "--tilt": tilt } as React.CSSProperties}
                >
                  {digit}
                </span>
              ))}
            </span>
          </p>
          <h1 className="rise title mt-4 text-3xl sm:text-5xl" style={riseDelay(520)}>
            Oops, the toolbox got stuck.
          </h1>
          <p className="rise mt-3 max-w-md text-lg text-muted-foreground" style={riseDelay(580)}>
            We couldn&apos;t find this page. It may have moved, or the link has a typo.
          </p>
          <div className="rise mt-8 flex flex-col gap-3 sm:flex-row" style={riseDelay(660)}>
            <Button asChild size="lg" className="group">
              <Link href="/">
                <ArrowLeft className="transition-transform motion-safe:group-hover:-translate-x-1" />
                Back to home
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="group">
              <Link href="/tools">
                <LayoutGrid className="transition-transform duration-300 motion-safe:group-hover:rotate-90" />
                See all tools
              </Link>
            </Button>
          </div>
        </div>
      </main>
    </PageTransition>
  )
}
