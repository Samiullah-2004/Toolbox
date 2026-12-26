"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { Download, Share, SquarePlus } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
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
      <Button variant="outline" size="sm" onClick={install} className="hidden gap-1.5 lg:inline-flex">
        <Download aria-hidden="true" />
        Install app
      </Button>
      {help}
    </>
  )
}

/** A row in the phone menu */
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
        className="flex w-full items-center gap-3 rounded-2xl bg-[var(--marigold)] px-4 py-3 text-left text-[#0a0b1a] transition-[scale,filter] duration-150 hover:brightness-105 active:scale-[0.98]"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0a0b1a] text-[var(--marigold)]">
          <Download className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block font-semibold">Install the Toolbox app</span>
          <span className="block text-sm text-[#0a0b1a]/75">Free. Opens from your home screen, no browser bar.</span>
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
      toast("Install Toolbox on your phone?", {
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

/** The steps for browsers without an install dialog */
function InstallHelp({ open, onOpenChange, state }: { open: boolean; onOpenChange: (open: boolean) => void; state: InstallState }) {
  const mac = state === "mac-safari"
  const steps = mac
    ? [
        { icon: SquarePlus, text: "In the menu bar at the top of the screen, open File." },
        { icon: Download, text: "Choose Add to Dock, then Add." },
      ]
    : [
        { icon: Share, text: "Tap the Share button (a square with an arrow pointing up)." },
        { icon: SquarePlus, text: "Scroll down and tap Add to Home Screen." },
        { icon: Download, text: "Tap Add. Toolbox appears on your home screen." },
      ]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Install Toolbox</DialogTitle>
          <DialogDescription>
            {mac ? "Safari adds Toolbox to your Dock in two steps." : "Your phone adds Toolbox to the home screen in three steps."}
          </DialogDescription>
        </DialogHeader>
        <ol className="grid gap-3">
          {steps.map(({ icon: Icon, text }, i) => (
            <li key={text} className="flex items-start gap-3 rounded-2xl bg-muted/60 p-3">
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--marigold)] text-[#0a0b1a]")}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="pt-1.5 leading-snug">
                <span className="sr-only">Step {i + 1}: </span>
                {text}
              </span>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  )
}
