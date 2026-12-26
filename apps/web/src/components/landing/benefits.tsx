import { Stagger, StaggerItem } from "@/components/motion/reveal"
import { SectionTitle } from "@/components/landing/section-title"
import { DAILY_SERVER_JOBS, tools } from "@/lib/tools"

const onDevice = tools.filter((t) => t.runsOn === "browser").length

/**
 * Why Toolbox, as a bento: each tile shows its point instead of an icon and a paragraph. Two big
 * tiles (privacy, Urdu) and three small ones. The WhatsApp meter fills when it scrolls into view.
 */
export function Benefits() {
  return (
    <section aria-labelledby="why-title" className="py-20 sm:py-24">
      <div className="container-page">
        <SectionTitle id="why-title" title="Made for everyday files in Pakistan." description="For students, families and anyone with a file that needs fixing, on any phone." />

        <Stagger as="ul" gap={90} className="mt-12 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          <StaggerItem as="li" className="sm:col-span-2">
            <article className="flex h-full flex-col justify-between gap-8 rounded-[1.75rem] bg-[var(--fill-audio)] p-6 text-[#0a0b1a] sm:flex-row sm:items-end sm:p-8">
              <p className="display text-[7rem] leading-[0.8] sm:text-[9rem]" aria-hidden="true">
                {onDevice}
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
              <p lang="ur" dir="rtl" aria-hidden="true" className="urdu text-left text-6xl text-[var(--cat-pdf)]">
                اردو
              </p>
              <div>
                <h3 className="title text-2xl">Reads Urdu</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">
                  Turn a photo of an Urdu notice into text you can copy and search.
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
              <svg aria-hidden="true" viewBox="0 0 60 96" className="h-24 w-auto self-start">
                <rect x="3" y="3" width="54" height="90" rx="10" fill="none" stroke="currentColor" strokeWidth="4" />
                <rect x="12" y="16" width="36" height="20" rx="4" fill="var(--fill-video)" />
                <rect x="12" y="62" width="36" height="14" rx="7" fill="var(--marigold)" />
                <rect x="12" y="42" width="24" height="4" rx="2" fill="currentColor" opacity="0.35" />
                <rect x="12" y="50" width="30" height="4" rx="2" fill="currentColor" opacity="0.35" />
              </svg>
              <div>
                <h3 className="title text-2xl">Works on any phone</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">Big buttons, no app to install, light enough for older phones and slow internet.</p>
              </div>
            </article>
          </StaggerItem>

          <StaggerItem as="li">
            <article className="flex h-full flex-col justify-between gap-6 rounded-[1.75rem] bg-[var(--marigold)] p-6 text-[#0a0b1a] sm:p-7">
              <p className="display text-7xl leading-none" aria-hidden="true">
                Rs 0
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
