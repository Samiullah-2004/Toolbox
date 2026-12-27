import Link from "next/link"
import { LayoutGrid } from "lucide-react"
import { SearchToolsButton } from "@/components/categories/search-button"
import { PageTransition } from "@/components/motion/page-transition"
import { LayerStack } from "@/components/stack/layer-stack"
import { notFoundStack } from "@/components/stack/specs"
import { buttonVariants } from "@/components/ui/button"
import { tools } from "@/lib/tools"

/** The site's pages drawn as a stack, with the one that was asked for as an empty outline */
export default function NotFound() {
  return (
    <PageTransition>
      <main id="main" className="flex-1">
        <div className="container-page grid gap-10 pt-[clamp(4rem,2.5rem+5vw,8rem)] pb-20 sm:pb-28 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="min-w-0 lg:col-span-6">
            <p className="type-figures text-muted-foreground">Error 404</p>
            <h1 className="type-h1 mt-4 text-balance">This page isn&apos;t here.</h1>
            <p className="type-lead mt-5">The link may be old or mistyped. All {tools.length} tools are still where they were.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/tools" transitionTypes={["nav-forward"]} className={buttonVariants({ size: "lg" })}>
                <LayoutGrid aria-hidden="true" />
                See all tools
              </Link>
              <SearchToolsButton />
            </div>
          </div>
          <div className="min-w-0 lg:col-span-6">
            <LayerStack spec={notFoundStack} size="panel" labels="leaders" arrival="view" className="mx-auto w-full max-w-120" />
          </div>
        </div>
      </main>
    </PageTransition>
  )
}
