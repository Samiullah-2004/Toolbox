import { Reveal } from "@/components/motion/reveal"
import { LiveDemo } from "@/components/landing/live-demo"
import { SectionTitle } from "@/components/landing/section-title"

export function DemoSection() {
  return (
    <section id="demo" aria-labelledby="demo-title" className="py-20 sm:py-24">
      <div className="container-page">
        <SectionTitle id="demo-title" title="Try four tools here." description="Drag the sliders and press the shapes. This is what the real tools do to your file." />
        <Reveal className="mt-10 sm:mt-12">
          <LiveDemo />
        </Reveal>
      </div>
    </section>
  )
}
