import { Languages, Lock, MessageCircle, Smartphone, Sparkles, Workflow } from "lucide-react"
import { SpotlightGroup } from "@/components/motion/spotlight-group"
import { Stagger, StaggerItem } from "@/components/motion/reveal"
import { SectionTitle } from "@/components/landing/section-title"

const benefits = [
  {
    icon: Lock,
    title: "Stays on your device",
    text: "22 tools run inside your browser. Your CNIC, results and photos never leave your phone or laptop.",
  },
  {
    icon: Languages,
    title: "Reads Urdu",
    text: "Turn a scanned Urdu notice into text you can copy, or have it read out in a natural Urdu voice.",
  },
  {
    icon: MessageCircle,
    title: "Ready for WhatsApp",
    text: "Make videos fit the 16 MB limit and turn any recording into a real voice note.",
  },
  {
    icon: Workflow,
    title: "Chain tools together",
    text: "Jugaad Mode passes the result of one tool into the next. Upload once, finish everything.",
  },
  {
    icon: Smartphone,
    title: "Works on any phone",
    text: "Big buttons, no app to install, and light enough for older phones and slow internet.",
  },
  {
    icon: Sparkles,
    title: "Free. Really.",
    text: "No sign-up, no watermark, no trial. Server tools allow 30 jobs a day so they stay fast for everyone.",
  },
]

export function Benefits() {
  return (
    <section aria-labelledby="why-title" className="py-24 sm:py-32">
      <div className="container-page">
        <SectionTitle id="why-title" eyebrow="Why Toolbox" title="Made for" accent="everyday files." description="Built for students and families in Pakistan, and anyone with a file that needs fixing." />
        <SpotlightGroup className="mt-14">
          <Stagger as="ul" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {benefits.map((benefit) => {
              const Icon = benefit.icon
              return (
                <StaggerItem as="li" key={benefit.title}>
                  <div className="spotlight h-full rounded-3xl border bg-card p-6 sm:p-7">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                      <Icon className="size-6" aria-hidden="true" />
                    </span>
                    <h3 className="mt-5 font-heading text-xl font-bold">{benefit.title}</h3>
                    <p className="mt-2 leading-relaxed text-muted-foreground">{benefit.text}</p>
                  </div>
                </StaggerItem>
              )
            })}
          </Stagger>
        </SpotlightGroup>
      </div>
    </section>
  )
}
