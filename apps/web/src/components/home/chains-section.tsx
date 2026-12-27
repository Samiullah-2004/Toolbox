import { ArrowRight } from "lucide-react"
import { StartChainButton } from "@/components/home/start-chain-button"
import { LineHeading } from "@/components/landing/line-heading"
import { ToolIcon } from "@/components/tools/tool-icon"
import { chainReady, chains } from "@/lib/jugaad"
import { getTool } from "@/lib/tools"

/**
 * Chains: ready-made runs of tools where each step hands its result to the next, so the file is
 * added only once. Four ruled rows; a chain whose tools are not all built yet says "Coming soon".
 */
export function ChainsSection() {
  return (
    <section id="chains" aria-labelledby="chains-title" className="section-y border-t">
      <div className="container-page grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-4">
          <LineHeading id="chains-title" lines={["Do several in a row."]} />
          <p className="type-lead mt-5">Pick a chain and add your file once. Each step hands its result to the next.</p>
        </div>

        <ul className="border-t lg:col-span-8">
          {chains.map((chain) => {
            const ready = chainReady(chain)
            return (
              <li key={chain.id} className="flex flex-col gap-4 border-b py-6 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <div className="min-w-0">
                  <h3 className="type-title">{chain.title}</h3>
                  <ol className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2">
                    {chain.steps.map((slug, i) => {
                      const tool = getTool(slug)!
                      return (
                        <li key={slug} className="flex items-center gap-2">
                          {i > 0 && (
                            <>
                              <ArrowRight className="size-4 text-ink-3" aria-hidden="true" />
                              <span className="sr-only">then</span>
                            </>
                          )}
                          <span className="flex min-h-11 items-center gap-2 rounded-sm border border-input py-1.5 pr-3 pl-1.5 text-[0.9375rem] font-medium">
                            <ToolIcon icon={tool.icon} category={tool.category} size="sm" />
                            {tool.name}
                          </span>
                        </li>
                      )
                    })}
                  </ol>
                </div>
                {ready ? (
                  <StartChainButton chain={chain} />
                ) : (
                  <span className="type-small shrink-0 text-ink-3">Coming soon</span>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
