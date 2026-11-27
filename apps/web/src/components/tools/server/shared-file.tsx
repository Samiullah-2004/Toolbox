"use client"

// The page a Temporary Share Link opens: what the file is, until when it can be downloaded, and a
// Download button. One-download links are only used up when Download is pressed, not by opening the page
// (WhatsApp and other apps open links to make previews).

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Download, LayoutGrid, Loader2, Timer } from "lucide-react"
import { Button } from "@/components/ui/button"
import { LiveMascot } from "@/components/brand/live-mascot"
import { formatBytes, whenText } from "@/lib/format"
import { SERVER_URL } from "@/lib/server"

interface Info {
  name: string
  type: string
  size: number
  expires: number
  once: boolean
}

type State = { status: "loading" } | { status: "ready"; info: Info } | { status: "gone"; message: string } | { status: "used"; info: Info }

/** "notes.txt" -> "TXT file" (the server's file type, like text/plain, means little to people) */
function kindOf(name: string) {
  const extension = /\.([a-z0-9]{1,5})$/i.exec(name)?.[1]
  return extension ? `${extension.toUpperCase()} file` : "File"
}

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

  if (state.status === "loading") {
    return (
      <p className="flex items-center gap-2 text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Opening the link
      </p>
    )
  }

  if (state.status === "gone") {
    return (
      <>
        <LiveMascot mood="oops" className="w-40 sm:w-48" />
        <h1 className="mt-6 text-3xl font-extrabold sm:text-4xl">This link has stopped working</h1>
        <p className="mt-3 max-w-md text-lg text-muted-foreground">{state.message}</p>
        <Button asChild size="lg" variant="outline" className="mt-8">
          <Link href="/tools">
            <LayoutGrid />
            See the free tools
          </Link>
        </Button>
      </>
    )
  }

  const { info } = state
  const used = state.status === "used"
  return (
    <>
      <LiveMascot className="w-32 sm:w-40" />
      <p className="mt-6 text-sm font-semibold tracking-wide text-primary uppercase">Someone shared a file with you</p>
      <h1 className="mt-2 max-w-full text-3xl font-extrabold break-words sm:text-4xl">{info.name}</h1>
      <p className="mt-2 text-muted-foreground">
        {formatBytes(info.size)} &middot; {kindOf(info.name)}
      </p>
      <p className="mt-4 flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-sm">
        <Timer className="size-4 text-primary" aria-hidden="true" />
        {used ? "Your download has started. This link works only once, so keep the file safe." : `Works until ${whenText(info.expires)}${info.once ? ", for one download" : ""}`}
      </p>
      {!used && (
        <Button asChild size="lg" className="group mt-8">
          {/* the server sends the file as a download, so the browser saves it with its own name */}
          <a href={`${SERVER_URL}/share/${encodeURIComponent(id)}/file`} onClick={() => info.once && setState({ status: "used", info })}>
            <Download className="transition-transform group-hover:translate-y-0.5" />
            Download
          </a>
        </Button>
      )}
      <p className="mt-8 max-w-md text-xs leading-relaxed text-muted-foreground">
        Only download files from people you know. Toolbox doesn&apos;t look inside shared files. Want to send one
        yourself?{" "}
        <Link href="/tools/share-link" className="font-medium text-primary underline-offset-4 hover:underline">
          Make a link
        </Link>
        .
      </p>
    </>
  )
}
