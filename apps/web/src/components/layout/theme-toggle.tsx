"use client"

import { useRef } from "react"
import { Monitor, Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Segmented, type SegmentedOption } from "@/components/layout/segmented"
import { switchTheme, useTheme, type Theme } from "@/lib/theme"

const options: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
]

// Sun and moon share one spot. CSS picks the icon from the theme class, so it is right before
// JavaScript loads. With animations on they turn and scale as they swap; in calm they only cross-fade.
const swap = "absolute transition-[opacity,scale,rotate] duration-[var(--dur-3)] ease-[var(--ease-enter)]"

export function ThemeToggle() {
  const { theme } = useTheme()
  const triggerRef = useRef<HTMLButtonElement>(null)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button ref={triggerRef} variant="ghost" size="icon" aria-label="Change theme" className="relative overflow-hidden">
          <Sun aria-hidden="true" className={`${swap} dark:opacity-0 motion-safe:dark:scale-50 motion-safe:dark:-rotate-90`} />
          <Moon
            aria-hidden="true"
            className={`${swap} opacity-0 motion-safe:scale-50 motion-safe:rotate-90 dark:opacity-100 motion-safe:dark:scale-100 motion-safe:dark:rotate-0`}
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuRadioGroup value={theme} onValueChange={(v) => switchTheme(v as Theme, triggerRef.current)}>
          {options.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon aria-hidden="true" />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const segmentedOptions: SegmentedOption<Theme>[] = options.map(({ value, label, icon: Icon }) => ({
  value,
  label,
  icon: <Icon aria-hidden="true" className="size-4" />,
}))

/**
 * Segmented version for the phone menu and the footer. The new theme still grows out of the option
 * that was chosen. Pass `labelledBy` when a visible heading names it; otherwise it is called "Theme".
 */
export function ThemeSegmented({ labelledBy }: { labelledBy?: string } = {}) {
  const { theme } = useTheme()
  return (
    <Segmented
      options={segmentedOptions}
      value={theme}
      onChange={(value, origin) => switchTheme(value, origin)}
      label="Theme"
      labelledBy={labelledBy}
    />
  )
}
