"use client"

import { useId, useState } from "react"
import Link from "next/link"
import { AnimatePresence, m, type Variants } from "motion/react"
import { Menu, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Logo } from "@/components/brand/logo"
import { InstallMenuItem } from "@/components/layout/install-app"
import { MotionSegmented } from "@/components/layout/motion-toggle"
import { ThemeSegmented } from "@/components/layout/theme-toggle"
import { ToolIcon } from "@/components/tools/tool-icon"
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe"
import { categories, toolsInCategory } from "@/lib/tools"

const pages = [
  { href: "/tools", label: "Tools" },
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy" },
]

/**
 * The rows settle in one after another as the sheet opens: a short fade and a 12px glide on the
 * site's default spring (no overshoot), 30ms apart and never more than 180ms in all, so the menu is
 * usable at once. Calm mode keeps only the fade.
 */
const list: Variants = { hidden: {}, shown: { transition: { delayChildren: 0.06, staggerChildren: 0.03 } } }
const row: Variants = { hidden: { opacity: 0, x: 12 }, shown: { opacity: 1, x: 0 } }

const rowLink =
  "flex min-h-13 items-center gap-3 rounded-sm px-2 text-foreground transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:bg-hover active:bg-hover"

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
  const bar = "absolute left-0.5 h-0.5 w-4 bg-current"
  return (
    <span aria-hidden="true" className="relative block size-5">
      <m.span className={`${bar} top-1`} initial={false} animate={open ? { y: 5, rotate: 45 } : { y: 0, rotate: 0 }} />
      <m.span
        className={`${bar} top-[9px]`}
        initial={false}
        animate={open ? { opacity: 0, scaleX: 0.2 } : { opacity: 1, scaleX: 1 }}
        transition={{ duration: 0.16 }}
      />
      <m.span className={`${bar} top-3.5`} initial={false} animate={open ? { y: -5, rotate: -45 } : { y: 0, rotate: 0 }} />
    </span>
  )
}

function SectionLabel({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <p id={id} className="type-label mb-1 px-2 text-ink-3">
      {children}
    </p>
  )
}

export function MobileNav() {
  const [open, setOpen] = useState(false)
  const themeLabel = useId()
  const motionLabel = useId()
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
          <MenuIcon open={open} />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="gap-0 p-0">
        <SheetHeader className="h-[69px] justify-center border-b px-4 py-0 [--logo-paper:var(--popover)]">
          <SheetTitle asChild>
            <div onClick={() => setOpen(false)}>
              <Logo />
            </div>
          </SheetTitle>
          <SheetDescription className="sr-only">File types, site pages and settings</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-x-hidden overflow-y-auto px-3 py-5">
          <nav aria-label="File types">
            <SectionLabel>File types</SectionLabel>
            <m.ul variants={list} initial="hidden" animate="shown">
              {categories.map((category) => {
                const count = toolsInCategory(category.id).length
                return (
                  <m.li key={category.id} variants={row}>
                    <SheetClose asChild>
                      <Link href={`/category/${category.id}`} className={rowLink}>
                        <ToolIcon icon={category.icon} category={category.id} size="sm" />
                        <span className="flex-1 font-semibold">{category.name}</span>
                        <span className="type-figures text-ink-3">
                          {count} {count === 1 ? "tool" : "tools"}
                        </span>
                      </Link>
                    </SheetClose>
                  </m.li>
                )
              })}
            </m.ul>
          </nav>

          <nav aria-label="Pages" className="border-t pt-5">
            <SectionLabel>Pages</SectionLabel>
            <ul>
              {pages.map((page) => (
                <li key={page.href}>
                  <SheetClose asChild>
                    <Link href={page.href} className={`${rowLink} font-semibold`}>
                      {page.label}
                    </Link>
                  </SheetClose>
                </li>
              ))}
            </ul>
            <InstallMenuItem onDone={() => setOpen(false)} />
          </nav>

          <div className="space-y-5 border-t pt-5">
            <div>
              <SectionLabel id={themeLabel}>Theme</SectionLabel>
              <ThemeSegmented labelledBy={themeLabel} />
            </div>
            <div>
              <SectionLabel id={motionLabel}>Motion</SectionLabel>
              <MotionSegmented labelledBy={motionLabel} />
            </div>
          </div>
        </div>

        <p className="border-t px-5 py-4 text-[0.9375rem] text-muted-foreground">Free to use. No sign-up, ever.</p>
      </SheetContent>
    </Sheet>
  )
}
