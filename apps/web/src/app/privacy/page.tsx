import type { Metadata } from "next"
import Link from "next/link"
import { CloudUpload, EyeOff, Lock, Timer } from "lucide-react"
import { PageTransition } from "@/components/motion/page-transition"
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal"
import { RisingWords } from "@/components/motion/rising-words"
import { PrivacyBadge } from "@/components/tools/privacy-badge"
import { riseDelay } from "@/lib/motion"
import { DAILY_SERVER_JOBS, tools } from "@/lib/tools"

export const metadata: Metadata = {
  title: "Privacy",
  description: "How Toolbox handles your files: most tools never upload them, and server tools delete them after 1 hour.",
}

const browserCount = tools.filter((t) => t.runsOn === "browser").length
const serverCount = tools.length - browserCount

const points = [
  {
    icon: Lock,
    title: `${browserCount} tools never upload your file`,
    text: "They run inside your browser using your own device. The file stays with you from start to finish.",
  },
  {
    icon: CloudUpload,
    title: `${serverCount} tools use our server`,
    text: "Jobs like reading text from photos and speech to text need more power. The file is sent over a secure (HTTPS) connection and used only for your job.",
  },
  {
    icon: Timer,
    title: "Deleted after 1 hour",
    text: "Files sent to our server are deleted on their own after 1 hour, whether you download the result or not. A Temporary Share Link keeps its file only until the link stops working.",
  },
  {
    icon: EyeOff,
    title: "We never look inside",
    text: "We don't read, keep, share or log the contents of your files. We only keep basic usage numbers, like how many jobs each tool ran today.",
  },
]

export default function PrivacyPage() {
  return (
    <PageTransition>
      <main id="main" className="flex-1">
        <div className="container-page max-w-3xl py-12 sm:py-16">
          <h1 className="title text-[clamp(2.5rem,8vw,4.5rem)] leading-[0.95]">
            <RisingWords text="Your files are your business." delay={40} gap={70} />
          </h1>
          <p className="rise mt-4 text-lg leading-relaxed text-muted-foreground" style={riseDelay(360)}>
            Toolbox is built so that most work happens on your own device. When a tool does need our server, it
            tells you before you start.
          </p>

          <div className="rise mt-6 flex flex-wrap gap-2" style={riseDelay(440)}>
            <PrivacyBadge runsOn="browser" />
            <PrivacyBadge runsOn="server" />
          </div>

          {/* the four promises rise in one after another; each icon pops in after its card */}
          <Stagger as="ul" gap={90} className="mt-10 grid gap-4 sm:grid-cols-2">
            {points.map(({ icon: Icon, title, text }) => (
              <StaggerItem as="li" key={title}>
                <div className="group chrome-card h-full rounded-[1.4rem] border bg-card p-6">
                  <span className="chrome-pop flex size-11 items-center justify-center rounded-2xl bg-marigold text-[#0a0b1a] transition-[scale,rotate] duration-300 ease-[var(--ease-spring)] motion-safe:group-hover:scale-110 motion-safe:group-hover:-rotate-6">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h2 className="title mt-4 text-xl">{title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>

          <Reveal className="mt-10 rounded-3xl border bg-muted/50 p-6 text-sm leading-relaxed text-muted-foreground">
            <p>
              <span className="font-semibold text-foreground">No accounts, no login.</span> Toolbox never asks for
              your name, email or password, so there is no personal data for us to store.
            </p>
            <p className="mt-3">
              <span className="font-semibold text-foreground">The daily limit.</span> To keep the free server fast for
              everyone, each person gets {DAILY_SERVER_JOBS} server jobs a day. We count them with a scrambled code made
              from your internet address that changes every day; the address itself is never saved.
            </p>
            <p className="mt-3">
              <span className="font-semibold text-foreground">Temporary Share Link.</span> Your file is kept until the
              link stops working (after 1 hour, 1 day, 7 days or one download, as you choose), then deleted. Anyone
              with the link can download it. Each person can make 5 links a day.
            </p>
            <p className="mt-3">
              <span className="font-semibold text-foreground">The cut-out model.</span> Remove Background and Passport
              &amp; CNIC Photo use a small AI model. The first time, your browser downloads it from Hugging Face (about
              42 MB) and keeps it. Only the model travels; your photo stays on your device.
            </p>
            <p className="mt-3">
              <span className="font-semibold text-foreground">Text to Speech.</span> The natural voices are
              Microsoft&apos;s, so the text you type is sent to Microsoft&apos;s speech service to make the audio. Every
              other server tool runs on Toolbox&apos;s own server only.
            </p>
            <p className="mt-3">
              <span className="font-semibold text-foreground">Hidden photo details.</span> When the image tools save a
              picture, they leave out its hidden details, like the camera and the place it was taken.
            </p>
            <p className="mt-3">
              Questions? Read the{" "}
              <Link href="/#faq" className="font-medium text-primary underline-offset-4 hover:underline">
                FAQ
              </Link>{" "}
              or browse the{" "}
              <Link href="/tools" className="font-medium text-primary underline-offset-4 hover:underline">
                tools
              </Link>
              .
            </p>
          </Reveal>
        </div>
      </main>
    </PageTransition>
  )
}
