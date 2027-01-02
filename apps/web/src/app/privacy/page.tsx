import type { Metadata } from "next"
import Link from "next/link"
import { CloudUpload, EyeOff, Lock, Timer } from "lucide-react"
import { WhereFilesGo } from "@/components/landing/where-files-go"
import { PageTransition } from "@/components/motion/page-transition"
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
    text: "Jobs like reading text from photos and turning a PDF into a Word file need more power. The file is sent over a secure (HTTPS) connection and used only for your job.",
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
        <div className="container-page pt-[clamp(4rem,2.5rem+5vw,8rem)] pb-20 sm:pb-28">
          <h1 className="type-h1 text-balance">Where your file goes.</h1>
          <p className="type-lead mt-5">
            Toolbox is built so that most work happens on your own device. When a tool does need our server, it
            tells you before you start.
          </p>

          <div className="mt-12 sm:mt-16">
            <WhereFilesGo variant="page" />
          </div>

          <ul className="hairline-grid mt-16 sm:mt-20 sm:grid-cols-2">
            {points.map(({ icon: Icon, title, text }) => (
              <li key={title} className="p-6 sm:p-8">
                <Icon className="size-6 text-foreground" strokeWidth={1.75} aria-hidden="true" />
                <h2 className="type-title mt-4">
                  <span className="lm-line">
                    <span>{title}</span>
                  </span>
                </h2>
                <p className="type-prose mt-2 text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>

          <div className="type-prose mt-12 rounded-md bg-card p-6 text-muted-foreground sm:p-8">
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
              <span className="font-semibold text-foreground">AI models.</span> Remove Background, Passport &amp; CNIC Photo,
              Speech to Text, Subtitles and Translate Subtitles use AI models. The first time, your browser downloads the
              one it needs from Hugging Face (42 to 250 MB) and keeps it. Only the model travels; your photo, recording or
              subtitle file stays on your device.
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
              <Link href="/#faq" className="link-underline font-semibold text-foreground">
                FAQ
              </Link>{" "}
              or browse the{" "}
              <Link href="/tools" className="link-underline font-semibold text-foreground">
                tools
              </Link>
              .
            </p>
          </div>
        </div>
      </main>
    </PageTransition>
  )
}
