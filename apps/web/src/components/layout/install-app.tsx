"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Download, Share, SquarePlus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { getInstallState, promptInstall, subscribeInstall, type InstallState } from "@/lib/install"

const OFFER_KEY = "toolbox-install-offer-seen"

/** What installing can do here. "none" on the server, while hydrating, and once Toolbox is installed. */
function useInstallState(): InstallState {
  return useSyncExternalStore(subscribeInstall, getInstallState, () => "none")
}

/** Shows the browser's own install dialog, or (iPhone, Mac Safari) the steps to add Toolbox by hand */
function useInstall() {
  const state = useInstallState()
  const [helpOpen, setHelpOpen] = useState(false)
  const install = async () => {
    if (state === "prompt") {
      const installed = await promptInstall()
      if (installed) toast.success("Toolbox is installed", { description: "Open it from its icon, like any other app." })
    } else if (state === "ios" || state === "mac-safari") {
      setHelpOpen(true)
    }
  }
  const help = <InstallHelp open={helpOpen} onOpenChange={setHelpOpen} state={state} />
  return { state, install, help }
}

/** The header button (laptops and big screens). Hidden when installing is not possible or already done. */
export function InstallButton() {
  const { state, install, help } = useInstall()
  if (state === "none") return help
  return (
    <>
      <Button variant="outline" onClick={install} className="hidden px-3.5 lg:inline-flex">
        <Download aria-hidden="true" />
        Install app
      </Button>
      {help}
    </>
  )
}

/**
 * A row in the phone menu and the footer: a plain row like the links around it (an icon, a name and
 * one line of help), so installing is offered without shouting.
 */
export function InstallMenuItem({ onDone }: { onDone?: () => void }) {
  const { state, install, help } = useInstall()
  if (state === "none") return help
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          await install()
          if (state === "prompt") onDone?.()
        }}
        className="group flex min-h-13 w-full items-center gap-3 rounded-sm px-2 py-2 text-left transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:bg-hover"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-sm border bg-card text-foreground">
          <Download className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block font-semibold text-foreground">Install the app</span>
          <span className="block text-[0.8125rem] leading-snug text-muted-foreground">Opens from your home screen, with no browser bar.</span>
        </span>
      </button>
      {help}
    </>
  )
}

/**
 * Once per browser, on phones and tablets: when Toolbox can be installed, a small message offers it.
 * It waits a while so it never interrupts the first look at the page.
 */
export function InstallOffer() {
  const { state, install, help } = useInstall()

  useEffect(() => {
    if (state === "none") return
    let seen = true
    try {
      seen = localStorage.getItem(OFFER_KEY) === "1"
    } catch {}
    if (seen || !window.matchMedia("(pointer: coarse)").matches) return
    const remember = () => {
      try {
        localStorage.setItem(OFFER_KEY, "1")
      } catch {}
    }
    const timer = window.setTimeout(() => {
      toast("Install Toolbox on this device?", {
        description: "It opens from your home screen like any other app. Free, with nothing to sign up for.",
        duration: 15000,
        action: {
          label: "Install",
          onClick: () => {
            remember()
            void install()
          },
        },
        cancel: { label: "Not now", onClick: remember },
        onDismiss: remember,
        onAutoClose: remember,
      })
    }, 20000)
    return () => window.clearTimeout(timer)
    // install() only changes with state, which is a dependency already
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  return help
}

/** The steps for browsers without an install dialog: a numbered list, each step with the icon to look for */
function InstallHelp({ open, onOpenChange, state }: { open: boolean; onOpenChange: (open: boolean) => void; state: InstallState }) {
  const mac = state === "mac-safari"
  const steps = mac
    ? [
        { icon: SquarePlus, text: "In the menu bar at the top of the screen, open File." },
        { icon: Download, text: "Choose Add to Dock, then Add." },
      ]
    : [
        { icon: Share, text: "Tap the Share button (a square with an arrow pointing up). If you cannot see it, tap the three dots first." },
        { icon: SquarePlus, text: "Scroll down and tap Add to Home Screen." },
        { icon: Download, text: "Tap Add. Toolbox appears on your home screen." },
      ]
  const opener = useRef<HTMLElement | null>(null)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md"
        onOpenAutoFocus={() => {
          // focus has not moved into the dialog yet, so this is still the button that opened it
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          if (opener.current?.isConnected) opener.current.focus()
          opener.current = null
        }}
      >
        <DialogHeader>
          <DialogTitle>Install Toolbox</DialogTitle>
          <DialogDescription>
            {mac ? "Safari adds Toolbox to your Dock in two steps." : "Your iPhone or iPad adds Toolbox to the home screen in three steps."}
          </DialogDescription>
        </DialogHeader>
        <ol className="hairline-grid rounded-md">
          {steps.map(({ icon: Icon, text }, i) => (
            <li key={text} className="flex items-start gap-3 bg-popover p-3">
              <span aria-hidden="true" className="w-5 shrink-0 pt-0.5 font-figures text-[0.9375rem] text-ink-3">
                {i + 1}
              </span>
              <span className="flex-1 leading-snug">
                <span className="sr-only">Step {i + 1}: </span>
                {text}
              </span>
              <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  )
}
