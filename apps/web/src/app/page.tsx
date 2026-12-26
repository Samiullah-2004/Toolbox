import { JugaadSection } from "@/components/home/jugaad-section"
import { Benefits } from "@/components/landing/benefits"
import { Closing } from "@/components/landing/closing"
import { DemoSection } from "@/components/landing/demo-section"
import { DropSection } from "@/components/landing/drop-section"
import { Faq } from "@/components/landing/faq"
import { Hero } from "@/components/landing/hero"
import { Marquee } from "@/components/landing/marquee"
import { Steps } from "@/components/landing/steps"

/**
 * The landing page: what Toolbox is, then proof, then how it works, then answers. Every section ends
 * at the same single action, "Start now", which leads to the six categories.
 */
export default function HomePage() {
  return (
    <main id="main" className="flex-1">
      <Hero />
      <DemoSection />
      <Marquee />
      <Steps />
      <DropSection />
      <Benefits />
      <JugaadSection />
      <Faq />
      <Closing />
    </main>
  )
}
