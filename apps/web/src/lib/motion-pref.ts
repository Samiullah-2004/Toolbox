// The site's own motion setting. "full" = every animation; "calm" = gentle fades and colour changes
// only (for people who get dizzy from movement). With no choice saved, it follows the device:
// "reduce motion" (Windows: Animation effects off, macOS/iOS: Reduce motion) means calm.
//
// The choice lives on <html data-motion="full|calm">, set before first paint by the init script, so
// CSS (including Tailwind's motion-safe: and motion-reduce: variants) and every component read the
// same value. Changing it updates the attribute and tells subscribers.

export type MotionMode = "full" | "calm"
export type MotionChoice = MotionMode | "system"

export const MOTION_STORAGE_KEY = "toolbox-motion"
const QUERY = "(prefers-reduced-motion: reduce)"
const EVENT = "toolbox-motion-change"

/** Runs before first paint (inlined in <head>, next to the theme script) */
// If storage is blocked (privacy settings, sandboxed frames) it still follows the device.
export const motionInitScript = `(function(){var d=document.documentElement,s=null;try{s=localStorage.getItem("${MOTION_STORAGE_KEY}")}catch(_){}var m=s==="full"||s==="calm"?s:"full";if(m!==s){try{m=matchMedia("${QUERY}").matches?"calm":"full"}catch(_){}}d.setAttribute("data-motion",m)})()`

function readChoice(): MotionChoice {
  try {
    const saved = localStorage.getItem(MOTION_STORAGE_KEY)
    return saved === "full" || saved === "calm" ? saved : "system"
  } catch {
    return "system"
  }
}

const systemMode = (): MotionMode => (window.matchMedia(QUERY).matches ? "calm" : "full")

/** The mode in effect right now (in the browser) */
export function currentMotionMode(): MotionMode {
  if (typeof document === "undefined") return "full"
  const attr = document.documentElement.getAttribute("data-motion")
  if (attr === "full" || attr === "calm") return attr
  const choice = readChoice()
  return choice === "system" ? systemMode() : choice
}

/** Save a choice ("system" forgets it) and apply it at once */
export function setMotionChoice(choice: MotionChoice) {
  try {
    if (choice === "system") localStorage.removeItem(MOTION_STORAGE_KEY)
    else localStorage.setItem(MOTION_STORAGE_KEY, choice)
  } catch {
    // storage blocked: still apply for this visit
  }
  const mode = choice === "system" ? systemMode() : choice
  document.documentElement.setAttribute("data-motion", mode)
  window.dispatchEvent(new Event(EVENT))
}

export function getMotionChoice(): MotionChoice {
  return readChoice()
}

/** Calls back whenever the mode may have changed: the switch, another tab, or the device setting */
export function subscribeMotion(onChange: () => void) {
  const query = window.matchMedia(QUERY)
  const onSystem = () => {
    if (readChoice() === "system") document.documentElement.setAttribute("data-motion", systemMode())
    onChange()
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key !== MOTION_STORAGE_KEY) return
    const choice = readChoice()
    document.documentElement.setAttribute("data-motion", choice === "system" ? systemMode() : choice)
    onChange()
  }
  query.addEventListener("change", onSystem)
  window.addEventListener("storage", onStorage)
  window.addEventListener(EVENT, onChange)
  return () => {
    query.removeEventListener("change", onSystem)
    window.removeEventListener("storage", onStorage)
    window.removeEventListener(EVENT, onChange)
  }
}

/** True when the device itself asks for less motion (used to offer the switch once) */
export function deviceAsksForLessMotion() {
  return typeof window !== "undefined" && window.matchMedia(QUERY).matches
}
