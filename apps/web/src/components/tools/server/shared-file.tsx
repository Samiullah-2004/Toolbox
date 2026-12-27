"use client"

// The page a Temporary Share Link opens: what the file is, until when it can be downloaded, and a
// Download button. One-download links are only used up when Download is pressed, not by opening the page
// (WhatsApp and other apps open links to make previews).

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { AnimatePresence, m, type Variants } from "motion/react"
import { Download, Loader2, RotateCcw, Timer } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slab } from "@/components/stack/slab"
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

/** Why there is no file to show. Only "expired" says the link is over; "unreachable" may work in a minute. */
type Reason = "expired" | "missing" | "unreachable"

type State =
  | { status: "loading" }
  | { status: "ready"; info: Info }
  | { status: "gone"; reason: Reason; message: string }
  | { status: "used"; info: Info }

// The states cross-fade into one another; the ready page comes in piece by piece, 30ms apart
// (calm mode: fades only)
const ease = [0.16, 1, 0.3, 1] as const
const stateSwap: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.24, ease, staggerChildren: 0.03, delayChildren: 0.04 } },
  exit: { opacity: 0, transition: { duration: 0.16, ease } },
}
const item: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { opacity: { duration: 0.2 } } },
}
const frame = "flex w-full max-w-md flex-col items-center"

const OFFLINE = "The Toolbox server can't be reached right now. Check your internet, or try again in a minute."
const BUSY = "The Toolbox server had a problem. This usually passes, so keep the link and try again in a minute."
const STOPPED = "The time for this link is up, so its file was deleted. Ask for a new one."

const heading: Record<Reason, string> = {
  expired: "This link has expired.",
  missing: "We can't find this file.",
  unreachable: "We can't open this link right now.",
}

/** What the server's answer means for the link: 410 is over, 404 was never made (or is long gone), anything else may pass */
function reasonFor(status: number): Reason {
  return status === 410 ? "expired" : status === 404 ? "missing" : "unreachable"
}

export function SharedFile() {
  const { id } = useParams<{ id: string }>()
  const [state, setState] = useState<State>({ status: "loading" })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${SERVER_URL}/share/${encodeURIComponent(id)}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}))
        if (controller.signal.aborted) return
        if (!response.ok) {
          const reason = reasonFor(response.status)
          setState({ status: "gone", reason, message: reason === "unreachable" ? BUSY : (body.detail ?? STOPPED) })
          return
        }
        setState({ status: "ready", info: body as Info })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "gone", reason: "unreachable", message: OFFLINE })
      })
    return () => controller.abort()
  }, [id, attempt])

  // a page left open past the link's time says so by itself, instead of offering a download that fails
  const expires = state.status === "ready" ? state.info.expires : null
  useEffect(() => {
    if (expires === null) return
    const timer = setTimeout(() => setState({ status: "gone", reason: "expired", message: STOPPED }), Math.max(0, expires * 1000 - Date.now()))
    return () => clearTimeout(timer)
  }, [expires])

  const tryAgain = () => {
    setState({ status: "loading" })
    setAttempt((n) => n + 1)
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {state.status === "loading" ? (
        <m.p key="loading" variants={stateSwap} initial="hidden" animate="show" exit="exit" className="flex min-h-11 items-center gap-2 text-muted-foreground" role="status">
          <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />
          Opening the link
        </m.p>
      ) : state.status === "gone" ? (
        <m.div key="gone" variants={stateSwap} initial="hidden" animate="show" exit="exit" className={frame}>
          <m.div variants={item} aria-hidden="true">
            <Slab shape="page" phantom style={{ width: 160 }} />
          </m.div>
          <m.h1 variants={item} className="type-h1 mt-8 text-balance">
            {heading[state.reason]}
          </m.h1>
          <m.p variants={item} className="type-lead mt-3 text-balance">
            {state.message}
          </m.p>
          <m.div variants={item} className="mt-8 flex flex-wrap justify-center gap-3">
            {state.reason === "unreachable" && (
              <Button size="lg" onClick={tryAgain}>
                <RotateCcw />
                Try again
              </Button>
            )}
            <Button asChild size="lg" variant="outline">
              <Link href="/">Go to Toolbox</Link>
            </Button>
          </m.div>
        </m.div>
      ) : (
        <Ready
          key="ready"
          id={id}
          info={state.info}
          used={state.status === "used"}
          onUsed={() => setState({ status: "used", info: state.info })}
        />
      )}
    </AnimatePresence>
  )
}

function Ready({ id, info, used, onUsed }: { id: string; info: Info; used: boolean; onUsed: () => void }) {
  return (
    <m.div variants={stateSwap} initial="hidden" animate="show" exit="exit" className={frame}>
      <m.div variants={item} aria-hidden="true" className="relative">
        {/* once a one-download link is used, the file leaves the server: its slab becomes an outline */}
        <AnimatePresence mode="wait" initial={false}>
          <m.div key={used ? "used" : "file"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {used ? <Slab shape="page" phantom style={{ width: 160 }} /> : <Slab shape="page" face="file-type" ext={fileKindLabel(info.name).replace(/ file$/i, "").toUpperCase()} spine="utility" style={{ width: 160 }} />}
          </m.div>
        </AnimatePresence>
      </m.div>
      <m.h1 variants={item} className="type-h1 mt-8 text-balance">
        A file was shared with you.
      </m.h1>
      <m.p variants={item} className="type-figures-lg mt-4 max-w-full break-words text-foreground">
        {info.name} &middot; {formatBytes(info.size)} &middot; {fileKindLabel(info.name)}
      </m.p>
      <m.p variants={item} className="type-figures mt-1 flex items-center gap-1.5 text-muted-foreground">
        <Timer className="size-4 shrink-0" aria-hidden="true" />
        {/* once the download starts, the new words fade in over the old ones */}
        <AnimatePresence mode="wait" initial={false}>
          <m.span key={used ? "used" : "until"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {used
              ? "Your download has started. This link works only once, so keep the file safe."
              : `Works until ${whenText(info.expires)}${info.once ? ", or until it is downloaded once" : ""}`}
          </m.span>
        </AnimatePresence>
      </m.p>
      {used ? (
        <m.div variants={item} className="mt-8">
          <Button asChild size="lg" variant="outline">
            <Link href="/">Go to Toolbox</Link>
          </Button>
        </m.div>
      ) : (
        <m.div variants={item} className="mt-8 w-full max-w-full">
          <Button asChild size="lg" className="group max-w-full">
            {/* the server sends the file as a download, so the browser saves it with its own name */}
            <a href={`${SERVER_URL}/share/${encodeURIComponent(id)}/file`} onClick={() => info.once && onUsed()}>
              <Download className="transition-transform duration-[var(--dur-2)] motion-safe:group-hover:translate-y-0.5" />
              <span className="min-w-0 truncate">Download {info.name}</span>
            </a>
          </Button>
        </m.div>
      )}
      <m.p variants={item} className="mt-8 max-w-md text-sm leading-relaxed text-muted-foreground">
        Only download files from people you know. Toolbox doesn&apos;t look inside shared files. Want to send one
        yourself?{" "}
        <Link href="/tools/share-link" className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground">
          Make a link
        </Link>
        .
      </m.p>
    </m.div>
  )
}
