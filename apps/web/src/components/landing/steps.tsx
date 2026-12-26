import { Download, MousePointerClick, Upload } from "lucide-react"
import { GrowLine, Stagger, StaggerItem } from "@/components/motion/reveal"
import { SectionTitle } from "@/components/landing/section-title"

const steps = [
  { icon: MousePointerClick, title: "Pick", text: "Choose what you are working on: a PDF, a video, a photo, a sound." },
  { icon: Upload, title: "Drop", text: "Drop your file in. Most tools never upload it: your device does the work." },
  { icon: Download, title: "Download", text: "Press one button and save the result. Or send it straight to the next tool." },
]

/** Pick, drop, download: the same three steps every tool follows (the user's mental model) */
export function Steps() {
  return (
    <section id="how" aria-labelledby="how-title" className="py-24 sm:py-32">
      <div className="container-page">
        <SectionTitle id="how-title" eyebrow="How it works" title="Three steps." accent="Every tool." description="Learn it once, use it for all 35 tools." />
        <div className="relative mt-16">
          {/* the line that joins the steps draws itself (desktop only) */}
          <GrowLine className="absolute top-8 right-[16%] left-[16%] hidden h-px bg-border md:block" />
          <Stagger as="ol" gap={140} className="relative grid gap-10 md:grid-cols-3 md:gap-6">
            {steps.map((step, i) => {
              const Icon = step.icon
              return (
                <StaggerItem as="li" key={step.title} className="flex flex-col items-center text-center">
                  <span className="relative flex size-16 items-center justify-center rounded-2xl border bg-card shadow-lg shadow-black/5">
                    <Icon className="size-7 text-primary" aria-hidden="true" />
                    <span className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-full bg-primary font-mono text-xs font-bold text-primary-foreground">
                      {i + 1}
                    </span>
                  </span>
                  <h3 className="display mt-6 text-3xl">{step.title}</h3>
                  <p className="mt-3 max-w-xs leading-relaxed text-muted-foreground">{step.text}</p>
                </StaggerItem>
              )
            })}
          </Stagger>
        </div>
      </div>
    </section>
  )
}
