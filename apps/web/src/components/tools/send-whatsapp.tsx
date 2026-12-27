"use client"

import { useRef, useState } from "react"
import { Download, ExternalLink, MessageCircle, Share2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { canShareFile, isTouchDevice, openShareList, WHATSAPP_WEB, whatsappMessageUrl } from "@/lib/send"

const LABEL = "Send on WhatsApp"

/**
 * "Send on WhatsApp" under a result (see lib/send.ts for what browsers allow).
 * Only shown after a tool has run, so it never renders on the server and may ask the browser directly.
 */
export function SendOnWhatsApp({
  file,
  link,
  text,
  primary = false,
  onDownload,
  onShared,
}: {
  file: File
  /** The result is a share link: send the address, not the small text file it is saved in */
  link?: string
  /** The result is text: phones send the words themselves */
  text?: string
  /** The filled button: when sending on WhatsApp is what the tool is for */
  primary?: boolean
  onDownload: () => void
  onShared: () => void
}) {
  const [touch] = useState(isTouchDevice)
  const [shareable] = useState(() => canShareFile(file))
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const saveButton = useRef<HTMLButtonElement>(null)
  const webLink = useRef<HTMLAnchorElement>(null)
  const variant = primary ? "default" : "outline"

  if (link) {
    return (
      <Button asChild size="lg" variant={variant} className="w-full">
        <a href={whatsappMessageUrl(link)} target="_blank" rel="noopener noreferrer">
          <MessageCircle aria-hidden="true" />
          {LABEL}
          <span className="sr-only"> (opens WhatsApp)</span>
        </a>
      </Button>
    )
  }

  const words = text?.trim()
  const direct = touch && (words ? typeof navigator.share === "function" : shareable)

  const share = async (data: ShareData) => {
    const outcome = await openShareList(data)
    if (outcome === "shared") {
      setOpen(false)
      onShared()
    } else if (outcome === "failed") {
      // for example a file too big for the browser to hand over: show the way that always works
      setOpen(true)
    }
  }

  return (
    <>
      <Button
        ref={button}
        size="lg"
        variant={variant}
        className="w-full"
        aria-haspopup={direct ? undefined : "dialog"}
        onClick={() => (direct ? void share(words ? { text: words } : { files: [file] }) : setOpen(true))}
      >
        <MessageCircle aria-hidden="true" />
        {LABEL}
      </Button>
      {direct && <p className="text-center text-sm text-muted-foreground">Pick WhatsApp in the list, then choose a chat.</p>}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="sm:max-w-md"
          onOpenAutoFocus={(event) => {
            // the dialog would skip a link and start on the second choice
            event.preventDefault()
            ;(saveButton.current ?? webLink.current)?.focus()
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            button.current?.focus()
          }}
        >
          <DialogHeader>
            <DialogTitle>{LABEL}</DialogTitle>
            <DialogDescription>
              {touch
                ? "This browser can't hand this file to WhatsApp, so it takes two steps."
                : "A website can't put a file into a chat for you, so it takes two steps."}
            </DialogDescription>
          </DialogHeader>
          <ol className="hairline-grid rounded-md">
            {(touch
              ? ["Save the file to your phone with the button below.", "In WhatsApp, open a chat, tap the paperclip or plus sign, choose Document and pick the file."]
              : ["Press the button below. It saves the file and opens WhatsApp Web.", "Open a chat, then drag the file from your Downloads folder into it."]
            ).map((step, i) => (
              <li key={step} className="flex items-start gap-3 bg-popover p-3">
                <span aria-hidden="true" className="w-5 shrink-0 pt-0.5 font-figures text-[0.9375rem] text-ink-3">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="sr-only">Step {i + 1}: </span>
                  {step}
                </span>
              </li>
            ))}
          </ol>
          <p className="type-label truncate" title={file.name}>
            {file.name}
          </p>
          <div className="flex flex-col gap-2">
            {touch ? (
              <Button ref={saveButton} size="lg" onClick={onDownload}>
                <Download aria-hidden="true" />
                Save the file
              </Button>
            ) : (
              <Button asChild size="lg">
                {/* a real link, so no pop-up blocker stops it; the file is saved on the same click */}
                <a ref={webLink} href={WHATSAPP_WEB} target="_blank" rel="noopener noreferrer" onClick={onDownload}>
                  <ExternalLink aria-hidden="true" />
                  Save and open WhatsApp Web
                  <span className="sr-only"> (opens a new tab)</span>
                </a>
              </Button>
            )}
            {!touch && shareable && (
              <Button size="lg" variant="outline" onClick={() => void share({ files: [file] })}>
                <Share2 aria-hidden="true" />
                Share with an app on this computer
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
