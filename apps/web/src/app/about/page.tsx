import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { LiveMascot } from "@/components/brand/live-mascot"
import { MadeForUs } from "@/components/home/made-for-us"
import { PrivacySection } from "@/components/home/privacy-section"
import { tools } from "@/lib/tools"

export const metadata: Metadata = {
  title: "About",
  description:
    "Why Toolbox exists, where your files go, and why it is built for students and everyday users in Pakistan.",
}

export default function AboutPage() {
  return (
    <main id="main" className="flex-1">
      <section className="relative isolate overflow-hidden">
        <div className="container-page grid items-center gap-10 py-16 sm:py-24 md:grid-cols-[minmax(0,1fr)_16rem]">
          <div className="rise">
            <h1 className="title text-[clamp(2.75rem,9vw,5.5rem)] leading-[0.92]">Har kaam ka tool, ek hi box mein.</h1>
            <p lang="ur" dir="rtl" className="urdu mt-4 text-left text-2xl text-muted-foreground sm:text-3xl">
              ہر کام کا ٹول، ایک ہی باکس میں
            </p>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
              Toolbox is a free website with {tools.length} tools for fixing everyday files. There is nothing to
              install and no account to make. Pick what you are working on, drop your file, and download the result.
              It is a university project, built to be the kind of website we wished we had.
            </p>
            <Button asChild size="xl" className="group mt-8">
              <Link href="/tools" transitionTypes={["nav-forward"]}>
                Start now
                <ArrowRight className="transition-transform group-hover:translate-x-1" />
              </Link>
            </Button>
          </div>
          <LiveMascot className="mx-auto hidden w-56 animate-float md:block" />
        </div>
      </section>
      <MadeForUs />
      <PrivacySection />
    </main>
  )
}
