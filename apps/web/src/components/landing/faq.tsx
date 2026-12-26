import { SectionTitle } from "@/components/landing/section-title"
import { Stagger, StaggerItem } from "@/components/motion/reveal"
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

/**
 * Questions and answers. Native <details>: one opens at a time, it works without JavaScript, and
 * in browsers that can animate it the answer slides open (see "details" in globals.css) and rises
 * into place (motion-landing.css). The questions come in one after another when the list scrolls
 * into view. Calm mode: the answers and questions only fade in.
 */
export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="py-20 sm:py-24">
      <div className="container-page grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <SectionTitle id="faq-title" title="Good to know." description="Short answers to what people ask most." />
        <Stagger gap={60} className="border-t">
          {faqs.map((faq) => (
            <StaggerItem key={faq.q}>
              <details name="faq" className="faq group border-b">
                <summary className="flex min-h-18 cursor-pointer list-none items-center justify-between gap-6 py-5 text-left transition-colors [&::-webkit-details-marker]:hidden">
                  <span className="title text-xl leading-snug sm:text-2xl">{faq.q}</span>
                  <span
                    aria-hidden="true"
                    className="relative flex size-10 shrink-0 items-center justify-center rounded-full border transition-[background-color,border-color,rotate] duration-300 ease-[var(--ease-out)] group-open:rotate-45 group-open:border-primary group-open:bg-primary group-open:text-primary-foreground group-hover:border-foreground/40"
                  >
                    <span className="absolute h-0.5 w-4 rounded-full bg-current" />
                    <span className="absolute h-4 w-0.5 rounded-full bg-current" />
                  </span>
                </summary>
                <p className="lm-faq-answer max-w-2xl pb-6 text-lg leading-relaxed text-muted-foreground">{faq.a}</p>
              </details>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  )
}
