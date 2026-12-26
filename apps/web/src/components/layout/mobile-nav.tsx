"use client"

import { useState } from "react"
import Link from "next/link"
import { AnimatePresence, m, type Variants } from "motion/react"
import { ChevronRight, Menu, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Logo } from "@/components/brand/logo"
import { InstallMenuItem } from "@/components/layout/install-app"
import { MotionSegmented } from "@/components/layout/motion-toggle"
import { ThemeSegmented } from "@/components/layout/theme-toggle"
import { ToolIcon } from "@/components/tools/tool-icon"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"
import { riseDelay } from "@/lib/motion"
import { categories, tools, toolsInCategory } from "@/lib/tools"

const links = [
  { href: "/", label: "Home" },
  { href: "/tools", label: `All categories (${tools.length} tools)` },
  { href: "/#how", label: "How it works" },
  { href: "/about", label: "About Toolbox" },
  { href: "/privacy", label: "Privacy" },
]

const EASE_OUT = [0.23, 1, 0.32, 1] as const

/** One group of menu rows, sliding in one after another once the sheet starts to open */
const group = (delay: number): Variants => ({
  hidden: {},
  shown: { transition: { delayChildren: delay, staggerChildren: 0.04 } },
})
const row: Variants = {
  hidden: { opacity: 0, x: 28 },
  shown: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 420, damping: 32, opacity: { duration: 0.25, ease: EASE_OUT } } },
}

/**
 * Three bars that fold into a cross while the menu is open. In calm mode the two icons cross-fade
 * instead, because bars that only fade would leave an "=" sign behind.
 */
function MenuIcon({ open }: { open: boolean }) {
  const calm = useReducedMotionSafe()
  if (calm) {
    return (
      <span aria-hidden="true" className="relative grid size-5 place-items-center">
        <AnimatePresence initial={false}>
          <m.span
            key={open ? "close" : "menu"}
            className="absolute inset-0 grid place-items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </m.span>
        </AnimatePresence>
      </span>
    )
  }
  const bar = "absolute left-0.5 h-0.5 w-4 rounded-full bg-current"
  const spring = { type: "spring", stiffness: 520, damping: 30 } as const
  return (
    <span aria-hidden="true" className="relative block size-5">
      <m.span className={`${bar} top-1`} initial={false} animate={open ? { y: 5, rotate: 45 } : { y: 0, rotate: 0 }} transition={spring} />
      <m.span
        className={`${bar} top-[9px]`}
        initial={false}
        animate={open ? { opacity: 0, scaleX: 0.2 } : { opacity: 1, scaleX: 1 }}
        transition={{ duration: 0.18, ease: EASE_OUT }}
      />
      <m.span className={`${bar} top-3.5`} initial={false} animate={open ? { y: -5, rotate: -45 } : { y: 0, rotate: 0 }} transition={spring} />
    </span>
  )
}

export function MobileNav() {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="size-10 md:hidden" aria-label="Open menu">
          <MenuIcon open={open} />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[88vw] gap-0 p-0 sm:max-w-sm">
        <SheetHeader className="border-b p-4">
          <SheetTitle asChild>
            <div onClick={() => setOpen(false)}>
              <Logo />
            </div>
          </SheetTitle>
          <SheetDescription className="sr-only">Tool categories and site pages</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-7 overflow-x-hidden overflow-y-auto p-4">
          <InstallMenuItem onDone={() => setOpen(false)} />
          <div>
            <p className="mb-2 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Tool categories
            </p>
            <m.div className="grid gap-1" variants={group(0.12)} initial="hidden" animate="shown">
              {categories.map((category) => (
                <m.div key={category.id} variants={row}>
                  <SheetClose asChild>
                    <Link
                      href={`/category/${category.id}`}
                      className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-[background-color,scale] duration-150 hover:bg-muted active:scale-[0.98] active:bg-muted"
                    >
                      <ToolIcon
                        icon={category.icon}
                        category={category.id}
                        size="sm"
                        className="transition-transform duration-300 motion-safe:group-hover:-rotate-6 motion-safe:group-active:scale-90"
                      />
                      <span className="flex-1 font-medium">{category.name}</span>
                      <span className="text-xs text-muted-foreground">{toolsInCategory(category.id).length}</span>
                    </Link>
                  </SheetClose>
                </m.div>
              ))}
            </m.div>
          </div>

          <m.nav aria-label="Pages" className="grid gap-1 border-t pt-5" variants={group(0.34)} initial="hidden" animate="shown">
            {links.map((link) => (
              <m.div key={link.href} variants={row}>
                <SheetClose asChild>
                  <Link
                    href={link.href}
                    className="group flex items-center justify-between rounded-xl px-3 py-3 text-base font-medium transition-[background-color,scale] duration-150 hover:bg-muted active:scale-[0.98] active:bg-muted"
                  >
                    {link.label}
                    <ChevronRight className="size-4 text-muted-foreground transition-transform motion-safe:group-hover:translate-x-1" />
                  </Link>
                </SheetClose>
              </m.div>
            ))}
          </m.nav>

          <div className="rise" style={riseDelay(560)}>
            <p className="mb-2 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Theme</p>
            <ThemeSegmented />
          </div>
          <div className="rise" style={riseDelay(620)}>
            <p className="mb-2 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Animations</p>
            <MotionSegmented />
          </div>
        </div>

        <p className="border-t p-4 text-center text-sm text-muted-foreground">
          Free to use. No sign-up, no login.
        </p>
      </SheetContent>
    </Sheet>
  )
}
