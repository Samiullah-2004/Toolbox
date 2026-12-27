import { LineHeading } from "@/components/landing/line-heading"
import { DAILY_SERVER_JOBS } from "@/lib/tools"

const faqs = [
  {
    q: "Is Toolbox really free?",
    a: `Yes. Every tool is free, with no watermark. Tools that use our server allow ${DAILY_SERVER_JOBS} jobs a day per person, so the free server stays fast for everyone.`,
  },
  {
    q: "Do you keep my files?",
    a: 'No. Tools marked "On your device" never upload your file at all. Tools that need our server use your file for that one job and delete it after 1 hour. A Temporary Share Link keeps its file until the link stops working.',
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
    q: "What are chains?",
    a: "A chain joins tools in a row. For example: take the sound out of a lecture video, trim it, and save it as a WhatsApp voice note, and you add the file only once.",
  },
]

/**
 * Questions and answers in hairline rows. Native <details name="faq">: one opens at a time and it
 * works without JavaScript. Where the browser can animate <details> the answer slides open
 * (details.faq in globals.css) and settles in (lm-faq-answer, motion-landing.css); calm mode fades.
 */
export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="section-y border-t">
      <div className="container-page grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-4">
          <LineHeading id="faq-title" lines={["Questions people ask."]} />
        </div>
        <div className="border-t lg:col-span-8">
          {faqs.map((faq) => (
            <details key={faq.q} name="faq" className="faq group border-b">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-left [&::-webkit-details-marker]:hidden">
                <span className="type-label text-[1.0625rem]">{faq.q}</span>
                <span aria-hidden="true" className="lm-plus relative flex size-6 shrink-0 items-center justify-center text-muted-foreground group-hover:text-foreground group-open:text-foreground">
                  <span className="absolute h-px w-3.5 bg-current" />
                  <span className="absolute h-3.5 w-px bg-current" />
                </span>
              </summary>
              <p className="lm-faq-answer type-prose pb-6 text-muted-foreground">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
