import { Stagger, StaggerItem } from "@/components/motion/reveal"
import { CountOnView } from "@/components/motion/count-on-view"
import { CountUp } from "@/components/motion/count-up"
import { SectionTitle } from "@/components/landing/section-title"
import { DAILY_SERVER_JOBS, tools } from "@/lib/tools"

const onDevice = tools.filter((t) => t.runsOn === "browser").length

/**
 * Why Toolbox, as a bento: each tile shows its point instead of an icon and a paragraph. Two big
 * tiles (privacy, Rs 0) and three small ones. When the bento scrolls into view the big number counts
 * up, the price falls to Rs 0, the WhatsApp meter shrinks and the phone draws itself. The HTML holds
 * the final numbers; in calm mode they are simply shown and the drawings fade in.
 */
export function Benefits() {
  return (
    <section aria-labelledby="why-title" className="py-20 sm:py-24">
      <div className="container-page">
        <SectionTitle id="why-title" title="Made for everyday files in Pakistan." description="For students, families and anyone with a file that needs fixing, on any phone." />

        <Stagger as="ul" gap={90} className="mt-12 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          <StaggerItem as="li" className="sm:col-span-2">
            <article className="flex h-full flex-col justify-between gap-8 rounded-[1.75rem] bg-[var(--fill-audio)] p-6 text-[#0a0b1a] sm:flex-row sm:items-end sm:p-8">
              <p className="display text-[7rem] leading-[0.8] tabular-nums sm:text-[9rem]" aria-hidden="true">
                <CountUp to={onDevice} />
              </p>
              <div className="max-w-sm">
                <h3 className="title text-2xl sm:text-3xl">{onDevice} tools never upload your file</h3>
                <p className="mt-2 leading-relaxed text-[#0a0b1a]/75">
                  They run inside your browser. Your CNIC, results and photos never leave your phone or laptop.
                </p>
              </div>
            </article>
          </StaggerItem>

          <StaggerItem as="li">
            <article className="flex h-full flex-col justify-between gap-6 rounded-[1.75rem] border bg-card p-6 sm:p-7">
              <p aria-hidden="true" className="display text-7xl leading-none text-[var(--cat-pdf)]">
                Aa
              </p>
              <div>
                <h3 className="title text-2xl">Reads text in photos</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">
                  Snap a notice or a page and get text you can copy, search and send.
                </p>
              </div>
            </article>
          </StaggerItem>

          <StaggerItem as="li">
            <article className="group/meter flex h-full flex-col justify-between gap-6 rounded-[1.75rem] border bg-card p-6 sm:p-7">
              <div aria-hidden="true">
                <div className="flex justify-between font-mono text-xs text-muted-foreground">
                  <span>48 MB video</span>
                  <span>16 MB line</span>
                </div>
                <div className="relative mt-2 h-3 overflow-hidden rounded-full bg-muted">
                  <span className="meter-fill absolute inset-y-0 left-0 w-[88%] origin-left rounded-full bg-[var(--fill-image)]" />
                  {/* the 16 MB line */}
                  <span className="absolute inset-y-0 left-[34%] w-0.5 bg-foreground" />
                </div>
              </div>
              <div>
                <h3 className="title text-2xl">Ready for WhatsApp</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">Shrink a video under the 16 MB limit, or turn a recording into a real voice note.</p>
              </div>
            </article>
          </StaggerItem>

          <StaggerItem as="li">
            <article className="flex h-full flex-col justify-between gap-6 rounded-[1.75rem] border bg-card p-6 sm:p-7">
              {/* the outline draws itself, then the screen's parts pop in one by one (motion-landing.css) */}
              <svg aria-hidden="true" viewBox="0 0 60 96" className="h-24 w-auto self-start overflow-visible">
                <path
                  className="lm-phone-outline"
                  d="M30 3 H47 A10 10 0 0 1 57 13 V83 A10 10 0 0 1 47 93 H13 A10 10 0 0 1 3 83 V13 A10 10 0 0 1 13 3 Z"
                  pathLength={1}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect className="lm-phone-part [--i:0]" x="12" y="16" width="36" height="20" rx="4" fill="var(--fill-video)" />
                <rect className="lm-phone-part [--i:1]" x="12" y="42" width="24" height="4" rx="2" fill="currentColor" opacity="0.35" />
                <rect className="lm-phone-part [--i:2]" x="12" y="50" width="30" height="4" rx="2" fill="currentColor" opacity="0.35" />
                <rect className="lm-phone-part [--i:3]" x="12" y="62" width="36" height="14" rx="7" fill="var(--marigold)" />
              </svg>
              <div>
                <h3 className="title text-2xl">Works on any phone</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">Big buttons, no app to install, light enough for older phones and slow internet.</p>
              </div>
            </article>
          </StaggerItem>

          <StaggerItem as="li">
            <article className="flex h-full flex-col justify-between gap-6 rounded-[1.75rem] bg-[var(--marigold)] p-6 text-[#0a0b1a] sm:p-7">
              {/* a price that falls to nothing; one line that never wraps, so nothing moves around it */}
              <p className="display text-7xl leading-none whitespace-nowrap tabular-nums [overflow-x:clip]" aria-hidden="true">
                <CountOnView from={500} to={0} prefix="Rs " />
              </p>
              <div>
                <h3 className="title text-2xl">Free. Really.</h3>
                <p className="mt-2 leading-relaxed text-[#0a0b1a]/75">No sign-up, no watermark, no trial. Server tools allow {DAILY_SERVER_JOBS} jobs a day each, so they stay fast for everyone.</p>
              </div>
            </article>
          </StaggerItem>
        </Stagger>
      </div>
    </section>
  )
}
