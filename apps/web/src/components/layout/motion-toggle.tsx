"use client"

import { Suspense, useEffect } from "react"
import { usePathname } from "next/navigation"
import { toast } from "sonner"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Segmented, type SegmentedOption } from "@/components/layout/segmented"
import { useMotionChoice, useMotionMode } from "@/hooks/use-reduced-motion-safe"
import { deviceAsksForLessMotion, setMotionChoice, type MotionChoice } from "@/lib/motion-pref"

/**
 * Remembers that the calm-mode offer was answered or seen. The header toast and the landing hero's
 * inline offer share it, so a person is asked once, in one place.
 */
export const MOTION_OFFER_KEY = "toolbox-motion-offer-seen"

/**
 * Two slabs of a file, in the same axonometric drawing as the logo. Animations on: the slabs are
 * pulled apart (an exploded view). Calm: they sit together. The change itself moves only when
 * animations are on (the transition is gated with motion-safe), so switching to calm simply closes it.
 */
export function StackGlyph({ open, className }: { open: boolean; className?: string }) {
  const slide = "transition-transform duration-0 motion-safe:duration-[var(--dur-3)] motion-safe:ease-[var(--ease-enter)]"
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      className={cn("size-5 shrink-0", className)}
    >
      <path d="M8.5 4.25 16.5 1.75v11l-8 2.5Z" className={slide} style={{ transform: open ? "none" : "translate(-1.5px, 0.75px)" }} />
      <path
        d="M3.5 6.75 11.5 4.25v11l-8 2.5Z"
        fill="currentColor"
        className={slide}
        style={{ transform: open ? "none" : "translate(1.5px, -0.75px)" }}
      />
    </svg>
  )
}

/**
 * The site's own Motion switch, next to the theme switch. On = every animation; off = calm mode
 * (fades only). The choice is remembered in this browser. People who get dizzy from movement can
 * keep it off; people whose computer simply has animations turned off can switch them on here.
 * Its name is its visible word, "Motion" (WCAG 2.5.3 label in name): shown from 1280px, read by
 * screen readers at every width; aria-pressed says whether it is on.
 */
export function MotionToggle() {
  const mode = useMotionMode()
  const on = mode === "full"
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-pressed={on}
      title={on ? "Animations: on" : "Animations: calm"}
      onClick={() => setMotionChoice(on ? "calm" : "full")}
      // below 360px the header has no room for a fourth button (it would scroll sideways at 320px);
      // the same switch is in the menu there
      className="max-[22.5rem]:hidden xl:w-auto xl:px-3"
    >
      <StackGlyph open={on} />
      <span className="sr-only xl:not-sr-only">Motion</span>
    </Button>
  )
}

const motionOptions: SegmentedOption<MotionChoice>[] = [
  { value: "full", label: "On", icon: <StackGlyph open className="size-4" /> },
  { value: "calm", label: "Calm" },
  { value: "system", label: "Device" },
]

/**
 * Three-way version for the phone menu and the footer: On, Calm, or follow the device. Pass
 * `labelledBy` when a visible heading names it; otherwise the group is called "Animations".
 */
export function MotionSegmented({ labelledBy }: { labelledBy?: string } = {}) {
  const choice = useMotionChoice()
  return (
    <Segmented
      options={motionOptions}
      value={choice}
      onChange={(value) => setMotionChoice(value)}
      label="Animations"
      labelledBy={labelledBy}
    />
  )
}

function MotionOfferToast() {
  const pathname = usePathname()
  // The landing hero shows its own inline offer, so the toast never appears on "/"; on the first
  // other page the person opens, it appears once.
  const onLanding = pathname === "/"
  useEffect(() => {
    if (onLanding) return
    let seen = true
    try {
      seen = localStorage.getItem(MOTION_OFFER_KEY) === "1" || localStorage.getItem("toolbox-motion") !== null
    } catch {}
    if (seen || !deviceAsksForLessMotion()) return
    const remember = () => {
      try {
        localStorage.setItem(MOTION_OFFER_KEY, "1")
      } catch {}
    }
    const timer = window.setTimeout(() => {
      toast("Animations are in calm mode", {
        id: "motion-offer",
        description:
          "Your device asks websites for less motion. You can turn the animations on here, or any time with the Motion button in the header or the menu.",
        duration: 14000,
        action: {
          label: "Turn on",
          onClick: () => {
            remember()
            setMotionChoice("full")
          },
        },
        cancel: {
          label: "Keep calm",
          onClick: () => {
            remember()
            setMotionChoice("calm")
          },
        },
        onDismiss: remember,
        onAutoClose: remember,
      })
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [onLanding])
  return null
}

/**
 * Once per browser: if the device asks for less motion and nothing was chosen yet, say why the site
 * is calm and offer to turn animations on. Many computers have animations off only to save power,
 * so people should know the switch exists. (In Suspense because it reads the current address.)
 */
export function MotionOffer() {
  return (
    <Suspense fallback={null}>
      <MotionOfferToast />
    </Suspense>
  )
}
