import Link from "next/link"
import { ArrowRight, Workflow } from "lucide-react"
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal"
import { ToolIcon } from "@/components/tools/tool-icon"
import { StartChainButton } from "@/components/home/start-chain-button"
import { chainReady, chains } from "@/lib/jugaad"
import { getTool } from "@/lib/tools"


export function JugaadSection() {
  return (
    <section id="jugaad" className="py-16 sm:py-24">
      <div className="container-page">
        <Reveal>
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-[oklch(0.25_0.04_230)] px-5 py-12 text-white sm:px-10 sm:py-14 lg:px-14">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 truck-stripe" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-[0.07] dot-grid [--foreground:white]" />

          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:items-center lg:gap-12">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-[oklch(0.86_0.15_88)]">
                <Workflow className="size-4" aria-hidden="true" />
                Jugaad Mode
              </p>
              <h2 className="display mt-5 text-4xl sm:text-5xl">
                Chain tools. <span className="text-[oklch(0.86_0.15_88)]">Upload once.</span>
              </h2>
              <p className="mt-4 text-base leading-relaxed text-white/75 sm:text-lg">
                The result of one tool goes straight into the next one. No downloading and uploading the same
                file again and again. Press Start, and Toolbox walks you through each step.
              </p>
            </div>

            <Stagger as="ul" gap={120} className="space-y-3">
              {chains.map((chain) => (
                <StaggerItem as="li" key={chain.id}>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm transition-colors duration-300 hover:border-white/25 hover:bg-white/[0.1] sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-white/90">{chain.title}</p>
                    {chainReady(chain) ? (
                      <StartChainButton chain={chain} />
                    ) : (
                      <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-xs text-white/70">Coming soon</span>
                    )}
                  </div>
                  <ol className="mt-3 flex flex-wrap items-center gap-1.5">
                    {chain.steps.map((slug, i) => {
                      const tool = getTool(slug)!
                      return (
                        <li key={slug} className="flex items-center gap-1.5">
                          {i > 0 && <ArrowRight className="size-3.5 text-white/40" aria-hidden="true" />}
                          <Link
                            href={`/tools/${slug}`}
                            className="flex items-center gap-1.5 rounded-xl bg-white py-1 pr-2.5 pl-1 text-[0.8rem] font-medium text-[#1e2433] transition hover:-translate-y-0.5 hover:shadow-lg sm:text-sm"
                          >
                            <ToolIcon
                              icon={tool.icon}
                              category={tool.category}
                              size="sm"
                              className="size-6 rounded-md [&_svg]:size-3.5"
                            />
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
        </div>
        </Reveal>
      </div>
    </section>
  )
}
