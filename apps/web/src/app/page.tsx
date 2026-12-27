import { PageTransition } from "@/components/motion/page-transition"
import { ChainsSection } from "@/components/home/chains-section"
import { Closing } from "@/components/landing/closing"
import { Faq } from "@/components/landing/faq"
import { FiveMoves } from "@/components/landing/five-moves"
import { Hero } from "@/components/landing/hero"
import { WhereFilesGo } from "@/components/landing/where-files-go"

/**
 * The landing page. The hero takes an example file apart; then the five things every tool does,
 * chains of tools, where a file goes, the questions people ask, and the same first decision again.
 */
export default function HomePage() {
  return (
    <PageTransition>
      <main id="main" className="flex-1">
        <Hero />
        <FiveMoves />
        <ChainsSection />
        <WhereFilesGo />
        <Faq />
        <Closing />
      </main>
    </PageTransition>
  )
}
