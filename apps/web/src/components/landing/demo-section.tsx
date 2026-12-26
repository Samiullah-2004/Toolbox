import { Reveal } from "@/components/motion/reveal"
import { LiveDemo } from "@/components/landing/live-demo"
import { SectionTitle } from "@/components/landing/section-title"

export function DemoSection() {
  return (
    <section id="demo" aria-labelledby="demo-title" className="pb-24 sm:pb-32">
      <div className="container-page">
        <SectionTitle id="demo-title" eyebrow="Live demo" title="Watch it" accent="work." description="Pick a tool below and see what it does to a file. Drag the sliders to try it yourself." />
        <Reveal className="mt-12">
          <LiveDemo />
        </Reveal>
      </div>
    </section>
  )
}
