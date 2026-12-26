import { PageTransition } from "@/components/motion/page-transition"
import { JugaadSection } from "@/components/home/jugaad-section"
import { Benefits } from "@/components/landing/benefits"
import { CategoriesSection } from "@/components/landing/categories-section"
import { Closing } from "@/components/landing/closing"
import { DemoSection } from "@/components/landing/demo-section"
import { DropSection } from "@/components/landing/drop-section"
import { Faq } from "@/components/landing/faq"
import { Hero } from "@/components/landing/hero"
import { Marquee } from "@/components/landing/marquee"
import { Steps } from "@/components/landing/steps"

/**
 * The landing page. It starts with the Box (push a file through and see it change), then explains
 * the three steps by scrolling one file through them, shows the six kinds of file, lets people try
 * four tools, and ends on the same decision: what's your file? Each section has its own form, so
 * the page never repeats one block seven times.
 */
export default function HomePage() {
  return (
    <PageTransition>
      <main id="main" className="flex-1">
        <Hero />
        <Steps />
        <CategoriesSection />
        <Marquee />
        <DemoSection />
        <JugaadSection />
        <DropSection />
        <Benefits />
        <Faq />
        <Closing />
      </main>
    </PageTransition>
  )
}
