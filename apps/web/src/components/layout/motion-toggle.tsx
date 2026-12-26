"use client"

import { useEffect } from "react"
import { m } from "motion/react"
import { Sparkles } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { useMotionChoice, useMotionMode } from "@/hooks/use-reduced-motion-safe"
import { deviceAsksForLessMotion, setMotionChoice, type MotionChoice } from "@/lib/motion-pref"

const OFFER_KEY = "toolbox-motion-offer-seen"

/**
 * The site's own Motion switch, next to the theme switch. On = every animation; off = calm mode
 * (fades only). The choice is remembered in this browser. People who get dizzy from movement can
 * keep it off; people whose computer simply has animations turned off can switch them on here.
 */
export function MotionToggle() {
  const mode = useMotionMode()
  const on = mode === "full"
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-pressed={on}
      aria-label="Animations"
      title={on ? "Animations are on (click for calm mode)" : "Calm mode (click to turn animations on)"}
      onClick={() => setMotionChoice(on ? "calm" : "full")}
      // below 360px the header has no room for a fourth button (it would scroll sideways at 320px);
      // the same switch is in the menu there ("Animations")
      className="relative max-[22.5rem]:hidden"
    >
      <Sparkles className={cn("transition-[opacity,transform] duration-300", on ? "text-marigold" : "opacity-60")} />
      {/* a slash through the sparkles in calm mode */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute h-0.5 w-5 rotate-45 rounded-full bg-current transition-transform duration-300",
          on ? "scale-x-0" : "scale-x-100"
        )}
      />
    </Button>
  )
}

/** Three-way version for the mobile menu: On, Calm, or follow the device */
export function MotionSegmented() {
  const choice = useMotionChoice()
  const options: { value: MotionChoice; label: string }[] = [
    { value: "full", label: "On" },
    { value: "calm", label: "Calm" },
    { value: "system", label: "Device" },
  ]
  return (
    <div role="radiogroup" aria-label="Animations" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
      {options.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={choice === value}
          onClick={() => setMotionChoice(value)}
          className={cn(
            "relative isolate flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium text-muted-foreground transition-colors",
            choice === value && "text-foreground"
          )}
        >
          {choice === value && <m.span layoutId="motion-thumb" className="absolute inset-0 -z-10 rounded-lg bg-background shadow-sm" />}
          {value === "full" && <Sparkles className="size-4" aria-hidden="true" />}
          {label}
        </button>
      ))}
    </div>
  )
}

/**
 * Once per browser: if the device asks for less motion and nothing was chosen yet, say why the site
 * is calm and offer to turn animations on. Many computers have animations off only to save power,
 * so people should know the switch exists.
 */
export function MotionOffer() {
  useEffect(() => {
    let seen = true
    try {
      seen = localStorage.getItem(OFFER_KEY) === "1" || localStorage.getItem("toolbox-motion") !== null
    } catch {}
    if (seen || !deviceAsksForLessMotion()) return
    const remember = () => {
      try {
        localStorage.setItem(OFFER_KEY, "1")
      } catch {}
    }
    const timer = window.setTimeout(() => {
      toast("Animations are in calm mode", {
        description: "Your device asks websites for less motion. You can turn the animations on here, or any time from the ✨ button or the menu.",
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
  }, [])
  return null
}
