import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { LineHeading } from "@/components/landing/line-heading"
import { PageTransition } from "@/components/motion/page-transition"
import { LayerStack } from "@/components/stack/layer-stack"
import { aboutStack } from "@/components/stack/specs"
import { buttonVariants } from "@/components/ui/button"
import { tools } from "@/lib/tools"

export const metadata: Metadata = {
  title: "About",
  description: "How Toolbox is built: free file tools with no sign-up, made as a university project on human-computer interaction.",
}

const onDevice = tools.filter((t) => t.runsOn === "browser").length
const onServer = tools.length - onDevice

const principles = [
  {
    term: "One decision per page.",
    text: "First you pick the kind of file, then the tool, then you do the job. Each page asks one question.",
  },
  {
    term: "Built for cheap phones and slow data.",
    text: "Pages stay light. The 3D drawing loads only on phones and laptops that can run it smoothly, and every tool shows its limits before you start.",
  },
  {
    term: "Your file stays with you.",
    text: `${onDevice} tools never upload your file. The other ${onServer} say so before you start, and delete the file after 1 hour (a share link keeps its file until the link stops working).`,
  },
  {
    term: "Calm when you want it.",
    text: "The Motion switch in the header turns movement off for the whole site. Everything still works, and nothing moves on its own.",
  },
]

const facts: { term: string; value: string }[] = [
  { term: "Tools", value: String(tools.length) },
  { term: "On your device", value: String(onDevice) },
  { term: "On our server", value: `${onServer}, files deleted on their own` },
  { term: "Accounts", value: "0" },
  { term: "Made in", value: "Pakistan, 2026" },
]

export default function AboutPage() {
  return (
    <PageTransition>
      <main id="main" className="flex-1">
        <section className="container-page grid gap-10 pt-[clamp(4rem,2.5rem+5vw,8rem)] pb-16 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="min-w-0 lg:col-span-6">
            <h1 className="type-h1 text-balance">How Toolbox is built.</h1>
            <p className="type-lead mt-5">
              Toolbox puts {tools.length} everyday file tools in one place: free, with no sign-up and no watermark. It was
              made as a university project for a course on human-computer interaction.
            </p>
          </div>
          <div className="min-w-0 lg:col-span-6">
            <LayerStack spec={aboutStack} size="panel" labels="leaders" arrival="view" className="mx-auto w-full max-w-120" />
          </div>
        </section>

        <section aria-labelledby="designed-title" className="section-y border-t">
          <div className="container-page grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4">
              <LineHeading id="designed-title" lines={["How it was designed"]} />
            </div>
            <dl className="border-t lg:col-span-8">
              {principles.map((p) => (
                <div key={p.term} className="grid gap-2 border-b py-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-8">
                  <dt className="type-title">{p.term}</dt>
                  <dd className="type-prose text-muted-foreground">{p.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section aria-labelledby="drawings-title" className="section-y border-t">
          <div className="container-page grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4">
              <LineHeading id="drawings-title" lines={["How the drawings work"]} />
            </div>
            <p className="type-prose text-muted-foreground lg:col-span-8">
              Each drawing is a set of flat layers placed in 3D space. Your screen shows them through perspective
              projection, like a camera: layers farther away look smaller. Shading makes the side facing the light
              brighter. On devices that can&apos;t run 3D smoothly, the same drawing is shown as a picture.
            </p>
          </div>
        </section>

        <section aria-labelledby="facts-title" className="section-y border-t">
          <div className="container-page grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4">
              <LineHeading id="facts-title" lines={["Facts"]} />
            </div>
            <div className="lg:col-span-8">
              <dl className="border-t">
                {facts.map((fact) => (
                  <div key={fact.term} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-6 border-b py-3">
                    <dt className="type-figures-lg text-muted-foreground">{fact.term}</dt>
                    <dd className="type-figures-lg text-foreground">{fact.value}</dd>
                  </div>
                ))}
              </dl>
              <Link href="/tools" transitionTypes={["nav-forward"]} className={buttonVariants({ size: "xl", className: "group mt-10" })}>
                Choose your file type
                <ArrowRight aria-hidden="true" className="motion-safe:transition-transform motion-safe:duration-[var(--dur-2)] motion-safe:group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </PageTransition>
  )
}
