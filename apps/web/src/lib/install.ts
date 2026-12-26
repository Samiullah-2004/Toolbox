// Installing Toolbox as an app.
//
// Chrome, Edge and Android fire "beforeinstallprompt" when the site can be installed. The small
// script below (inlined in <head>, before React) keeps that event, because it can fire before
// React is ready. Clicking our Install button then shows the browser's own install dialog.
// iPhones and iPads have no such event: there the button explains "Share, then Add to Home Screen".
// Safari on a Mac can "Add to Dock" from its File menu.

export type InstallState = "prompt" | "ios" | "mac-safari" | "none"

const READY = "toolbox-install-ready"

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }
type InstallWindow = Window & { __toolboxInstall?: InstallPromptEvent | null }

/** Runs before first paint (inlined in <head>, next to the theme script) */
export const installCaptureScript = `(function(){addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__toolboxInstall=e;dispatchEvent(new Event("${READY}"))});addEventListener("appinstalled",function(){window.__toolboxInstall=null;dispatchEvent(new Event("${READY}"))})})()`

function isInstalled() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function isIos() {
  const ua = navigator.userAgent
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
}

function isMacSafari() {
  const ua = navigator.userAgent
  return /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/.test(ua) && navigator.maxTouchPoints <= 1
}

/** What the Install button can do in this browser right now */
export function getInstallState(): InstallState {
  if (typeof window === "undefined" || isInstalled()) return "none"
  if ((window as InstallWindow).__toolboxInstall) return "prompt"
  if (isIos()) return "ios"
  if (isMacSafari()) return "mac-safari"
  return "none"
}

export function subscribeInstall(onChange: () => void) {
  const standalone = window.matchMedia("(display-mode: standalone)")
  window.addEventListener(READY, onChange)
  standalone.addEventListener("change", onChange)
  return () => {
    window.removeEventListener(READY, onChange)
    standalone.removeEventListener("change", onChange)
  }
}

/** Shows the browser's install dialog. Resolves true if the person installed Toolbox. */
export async function promptInstall() {
  const event = (window as InstallWindow).__toolboxInstall
  if (!event) return false
  try {
    await event.prompt()
    const { outcome } = await event.userChoice
    // a prompt can only be used once; the browser fires a new event if it can be offered again
    ;(window as InstallWindow).__toolboxInstall = null
    window.dispatchEvent(new Event(READY))
    return outcome === "accepted"
  } catch {
    // the browser refused to show it (for example not started by a tap); the button stays for another try
    return false
  }
}
