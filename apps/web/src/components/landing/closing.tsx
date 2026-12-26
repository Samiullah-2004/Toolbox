import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Magnetic } from "@/components/motion/magnetic"
import { Reveal } from "@/components/motion/reveal"

/** The last call: the same single action as the hero, so the page ends where it began */
export function Closing() {
  return (
    <section aria-labelledby="closing-title" className="pb-24 sm:pb-32">
      <div className="container-page">
        <Reveal>
          <div className="relative isolate overflow-hidden rounded-[2rem] border bg-card px-6 py-16 text-center sm:px-12 sm:py-24">
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_50%_100%,color-mix(in_oklch,var(--primary)_20%,transparent),transparent_70%)]" />
            <p className="eyebrow text-primary">Ready?</p>
            <h2 id="closing-title" className="display mx-auto mt-4 max-w-3xl text-4xl sm:text-6xl">
              Pick what you&apos;re <span className="text-glow">working on.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-md text-lg text-muted-foreground">Six kinds of files. One of them is yours.</p>
            <div className="mt-9 flex justify-center">
              <Magnetic>
                <Button asChild size="xl" className="group shadow-lg shadow-primary/25">
                  <Link href="/tools">
                    Start now
                    <ArrowRight className="transition-transform group-hover:translate-x-1" />
                  </Link>
                </Button>
              </Magnetic>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
