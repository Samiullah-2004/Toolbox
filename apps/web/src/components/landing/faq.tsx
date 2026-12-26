import { ChevronDown } from "lucide-react"
import { SectionTitle } from "@/components/landing/section-title"
import { DAILY_SERVER_JOBS } from "@/lib/tools"

const faqs = [
  {
    q: "Is Toolbox really free?",
    a: `Yes. Every tool is free, with no watermark. Tools that use our server allow ${DAILY_SERVER_JOBS} jobs a day per person, so the free server stays fast for everyone.`,
  },
  {
    q: "Do you keep my files?",
    a: 'No. Tools marked "On your device" never upload your file at all. Tools that need our server use your file for that one job and delete it after 1 hour.',
  },
  {
    q: "Do I need an account?",
    a: "No. There is no sign-up and no login. Open a tool and start.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes. Toolbox works in any modern browser on phones, tablets and laptops. Very large videos can be slow on older phones, so we warn you before you start.",
  },
  {
    q: "How big can my files be?",
    a: "On-device tools take videos and audio up to 500 MB, and PDFs and photos up to 100 MB. Server tools take files up to 10 MB and 20 pages.",
  },
  {
    q: 'What is "Jugaad Mode"?',
    a: "It joins tools into a chain. For example: take the sound out of a lecture video, trim it, and save it as a WhatsApp voice note, all from one upload.",
  },
]

/** Questions and answers. Native <details>: one opens at a time, and it works without JavaScript. */
export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="py-24 sm:py-32">
      <div className="container-page grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <SectionTitle id="faq-title" align="left" eyebrow="Questions" title="Good to" accent="know." description="Short answers to what people ask most." />
        <div className="divide-y rounded-3xl border bg-card">
          {faqs.map((faq) => (
            <details key={faq.q} name="faq" className="group px-5 sm:px-7">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-left text-base font-semibold transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
                {faq.q}
                <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform duration-300 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="pb-5 leading-relaxed text-muted-foreground group-open:motion-safe:animate-in group-open:motion-safe:fade-in group-open:motion-safe:slide-in-from-top-1">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
