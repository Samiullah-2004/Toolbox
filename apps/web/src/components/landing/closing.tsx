import type { CSSProperties } from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { LineHeading } from "@/components/landing/line-heading"
import { LayerStack } from "@/components/stack/layer-stack"
import { categoryStacks } from "@/components/stack/specs"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** The last screen ends on the first decision again: what kind of file is it? */
export function Closing() {
  return (
    <section
      aria-labelledby="closing-title"
      className="stk-on-fill overflow-x-clip bg-fill-pdf"
      style={{ "--ground": "var(--fill-pdf)" } as CSSProperties}
    >
      <div className="container-page grid items-center gap-8 py-14 md:grid-cols-2 md:py-10 lg:gap-12">
        <div className="flex flex-col items-start gap-8">
          <LineHeading id="closing-title" lines={["What's your file?"]} look="h1" />
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
            <Link
              href="/tools"
              transitionTypes={["nav-forward"]}
              className={cn(buttonVariants({ size: "xl" }), "group bg-on-fill text-white hover:bg-on-fill/85")}
            >
              Choose your file type
              <ArrowRight aria-hidden="true" className="motion-safe:transition-transform motion-safe:duration-[var(--dur-2)] motion-safe:group-hover:translate-x-0.5" />
            </Link>
            <p className="type-prose">Free. No sign-up, ever.</p>
          </div>
        </div>
        <div className="mx-auto w-full max-w-120">
          <LayerStack spec={categoryStacks.pdf} size="panel" labels="none" arrival="view" />
        </div>
      </div>
    </section>
  )
}
