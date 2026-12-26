import Link from "next/link"
import { ArrowRight, Workflow } from "lucide-react"
import { RevealTitle, Stagger, StaggerItem } from "@/components/motion/reveal"
import { TruckBorder } from "@/components/brand/truck-border"
import { StartChainButton } from "@/components/home/start-chain-button"
import { chainReady, chains } from "@/lib/jugaad"
import { getTool } from "@/lib/tools"


/**
 * Jugaad Mode, on a full-width band of marigold truck paint with bunting on both edges: the one loud
 * section in the middle of the page, because chaining tools is what no other site does.
 */
export function JugaadSection() {
  return (
    <section id="jugaad" aria-labelledby="jugaad-title" className="relative bg-[var(--marigold)] text-[#0a0b1a]">
      <TruckBorder id="jugaad-top" className="h-3" />
      <div className="container-page grid gap-10 py-16 sm:py-24 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-center lg:gap-14">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-[#0a0b1a] px-3 py-1 text-sm font-semibold text-[var(--marigold)]">
            <Workflow className="size-4" aria-hidden="true" />
            Jugaad Mode
          </p>
          <RevealTitle id="jugaad-title" className="title mt-5 text-[clamp(2.5rem,7vw,4.5rem)] leading-[0.95]">
            Chain tools. Upload once.
          </RevealTitle>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-[#0a0b1a]/80">
            The result of one tool goes straight into the next. No downloading and uploading the same file again
            and again. Press Start and Toolbox walks you through each step.
          </p>
        </div>

        <Stagger as="ul" gap={110} className="space-y-3">
          {chains.map((chain) => (
            <StaggerItem as="li" key={chain.id}>
              <div className="rounded-[1.4rem] bg-white p-4 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.5)] sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-base font-semibold">{chain.title}</h3>
                  {chainReady(chain) ? (
                    <StartChainButton chain={chain} />
                  ) : (
                    <span className="shrink-0 rounded-full bg-black/5 px-2.5 py-1 text-xs text-[#0a0b1a]/70">Coming soon</span>
                  )}
                </div>
                <ol className="mt-3 flex flex-wrap items-center gap-1.5">
                  {chain.steps.map((slug, i) => {
                    const tool = getTool(slug)!
                    return (
                      <li key={slug} className="flex items-center gap-1.5">
                        {i > 0 && <ArrowRight className="size-3.5 text-[#0a0b1a]/40" aria-hidden="true" />}
                        <Link
                          href={`/tools/${slug}`}
                          className="pressable flex min-h-9 items-center gap-1.5 rounded-full py-1 pr-3 pl-1 text-[0.8rem] font-medium ring-1 ring-black/10 hover:bg-black/5 sm:text-sm"
                        >
                          <span className="size-6 rounded-full" style={{ background: `var(--fill-${tool.category})` }} aria-hidden="true" />
                          {tool.name}
                        </Link>
                      </li>
                    )
                  })}
                </ol>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
      <TruckBorder id="jugaad-bottom" className="h-3 rotate-180" />
    </section>
  )
}
