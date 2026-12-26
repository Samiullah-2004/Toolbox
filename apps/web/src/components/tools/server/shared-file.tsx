"use client"

// The page a Temporary Share Link opens: what the file is, until when it can be downloaded, and a
// Download button. One-download links are only used up when Download is pressed, not by opening the page
// (WhatsApp and other apps open links to make previews).

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { AnimatePresence, m, type Variants } from "motion/react"
import { Download, LayoutGrid, Loader2, Timer } from "lucide-react"
import { Button } from "@/components/ui/button"
import { LiveMascot } from "@/components/brand/live-mascot"
import { formatBytes, whenText } from "@/lib/format"
import { fileKindLabel } from "@/lib/text"
import { SERVER_URL } from "@/lib/server"

interface Info {
  name: string
  type: string
  size: number
  expires: number
  once: boolean
}

type State = { status: "loading" } | { status: "ready"; info: Info } | { status: "gone"; message: string } | { status: "used"; info: Info }

// The states cross-fade into one another; the ready page comes in piece by piece (calm mode: fades)
const ease = [0.23, 1, 0.32, 1] as const
const stateSwap: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease, staggerChildren: 0.07, delayChildren: 0.05 } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.18, ease } },
}
const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 380, damping: 30, opacity: { duration: 0.3, ease } } },
}
const frame = "flex w-full flex-col items-center"

const OFFLINE = "The Toolbox server can't be reached right now. Check your internet, or try again in a minute."

export function SharedFile() {
  const { id } = useParams<{ id: string }>()
  const [state, setState] = useState<State>({ status: "loading" })

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${SERVER_URL}/share/${encodeURIComponent(id)}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}))
        setState(response.ok ? { status: "ready", info: body as Info } : { status: "gone", message: body.detail ?? "This link has stopped working." })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: "gone", message: error instanceof TypeError ? OFFLINE : "This link has stopped working." })
      })
    return () => controller.abort()
  }, [id])

  return (
    <AnimatePresence mode="wait" initial={false}>
      {state.status === "loading" ? (
        <m.p key="loading" variants={stateSwap} initial="hidden" animate="show" exit="exit" className="flex items-center gap-2 text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Opening the link
        </m.p>
      ) : state.status === "gone" ? (
        <m.div key="gone" variants={stateSwap} initial="hidden" animate="show" exit="exit" className={frame}>
          <m.div variants={item}>
            <LiveMascot mood="oops" className="w-40 sm:w-48" />
          </m.div>
          <m.h1 variants={item} className="mt-6 text-3xl font-extrabold sm:text-4xl">
            This link has stopped working
          </m.h1>
          <m.p variants={item} className="mt-3 max-w-md text-lg text-muted-foreground">
            {state.message}
          </m.p>
          <m.div variants={item}>
            <Button asChild size="lg" variant="outline" className="mt-8">
              <Link href="/tools">
                <LayoutGrid />
                See the free tools
              </Link>
            </Button>
          </m.div>
        </m.div>
      ) : (
        <Ready key="ready" id={id} info={state.info} used={state.status === "used"} onUsed={() => setState({ status: "used", info: state.info })} />
      )}
    </AnimatePresence>
  )
}

function Ready({ id, info, used, onUsed }: { id: string; info: Info; used: boolean; onUsed: () => void }) {
  return (
    <m.div variants={stateSwap} initial="hidden" animate="show" exit="exit" className={frame}>
      <m.div variants={item}>
        <LiveMascot className="w-32 sm:w-40" />
      </m.div>
      <m.p variants={item} className="mt-6 text-sm font-semibold tracking-wide text-primary uppercase">
        Someone shared a file with you
      </m.p>
      <m.h1 variants={item} className="mt-2 max-w-full text-3xl font-extrabold break-words sm:text-4xl">
        {info.name}
      </m.h1>
      <m.p variants={item} className="mt-2 text-muted-foreground">
        {formatBytes(info.size)} &middot; {fileKindLabel(info.name)}
      </m.p>
      <m.p variants={item} className="mt-4 flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-sm">
        <Timer className="size-4 shrink-0 text-primary" aria-hidden="true" />
        {/* once the download starts, the new words fade in over the old ones */}
        <AnimatePresence mode="wait" initial={false}>
          <m.span key={used ? "used" : "until"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {used ? "Your download has started. This link works only once, so keep the file safe." : `Works until ${whenText(info.expires)}${info.once ? ", for one download" : ""}`}
          </m.span>
        </AnimatePresence>
      </m.p>
      {!used && (
        <m.div variants={item}>
          <Button asChild size="lg" className="group mt-8">
            {/* the server sends the file as a download, so the browser saves it with its own name */}
            <a href={`${SERVER_URL}/share/${encodeURIComponent(id)}/file`} onClick={() => info.once && onUsed()}>
              <Download className="transition-transform group-hover:translate-y-0.5" />
              Download
            </a>
          </Button>
        </m.div>
      )}
      <m.p variants={item} className="mt-8 max-w-md text-xs leading-relaxed text-muted-foreground">
        Only download files from people you know. Toolbox doesn&apos;t look inside shared files. Want to send one
        yourself?{" "}
        <Link href="/tools/share-link" className="font-medium text-primary underline-offset-4 hover:underline">
          Make a link
        </Link>
        .
      </m.p>
    </m.div>
  )
}
