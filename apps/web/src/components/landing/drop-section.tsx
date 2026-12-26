import { Reveal } from "@/components/motion/reveal"
import { SmartDrop } from "@/components/home/smart-drop"
import { SectionTitle } from "@/components/landing/section-title"

/** For people who have a file but don't know the tool's name */
export function DropSection() {
  return (
    <section aria-labelledby="drop-title" className="border-y bg-card/30 py-24 sm:py-32">
      <div className="container-page grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <SectionTitle
          id="drop-title"
          align="left"
          eyebrow="Not sure?"
          title="Drop a file."
          accent="We'll point the way."
          description="Toolbox looks at what kind of file it is and shows only the tools that can work with it. Nothing is uploaded."
        />
        <Reveal delay={120}>
          <SmartDrop />
        </Reveal>
      </div>
    </section>
  )
}
