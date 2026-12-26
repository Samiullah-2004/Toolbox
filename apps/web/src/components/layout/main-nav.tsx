"use client"

import { Suspense, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { m } from "motion/react"
import { cn } from "cn"
import { activeSection, type Section } from "@/lib/nav"

// Three links, not nine: the categories live on the Tools page (Hick-Hyman law)
const items: { id: Section; href: string; label: string }[] = [
  { id: "tools", href: "/tools", label: "Tools" },
  { id: "how", href: "/#how", label: "How it works" },
  { id: "about", href: "/about", label: "About" },
]

function NavLinks({ active }: { active: Section | null }) {
  // The soft highlight slides to whichever link the mouse is over
  const [hovered, setHovered] = useState<Section | null>(null)
  // The active underline slides from link to link. When there was no underline before (coming from
  // a page with no active link), it grows out from its centre instead. Not on first paint: the server
  // HTML must show it, so it is there before (and without) JavaScript.
  const [previous, setPrevious] = useState(active)
  const [grow, setGrow] = useState(false)
  if (previous !== active) {
    setPrevious(active)
    setGrow(previous === null)
  }

  return (
    <ul className="flex items-center gap-1" onMouseLeave={() => setHovered(null)}>
      {items.map((item) => {
        const isActive = active === item.id
        return (
          <li key={item.id}>
            <Link
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              onMouseEnter={() => setHovered(item.id)}
              onFocus={() => setHovered(item.id)}
              onBlur={() => setHovered(null)}
              className={cn(
                "relative isolate flex h-10 items-center rounded-lg px-3.5 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground",
                isActive && "text-foreground"
              )}
            >
              {hovered === item.id && (
                <m.span layoutId="nav-hover" className="absolute inset-0 -z-10 rounded-lg bg-muted" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
              )}
              {item.label}
              {isActive && (
                <m.span
                  layoutId="nav-active"
                  className="absolute inset-x-3.5 -bottom-[13px] h-0.5 rounded-full bg-primary"
                  initial={grow ? { scaleX: 0, opacity: 0 } : false}
                  animate={{ scaleX: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 420, damping: 34, opacity: { duration: 0.2 } }}
                />
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function ActiveNavLinks() {
  return <NavLinks active={activeSection(usePathname())} />
}

export function MainNav() {
  return (
    <nav aria-label="Main">
      {/* The links render right away; the highlight appears once the current page is known */}
      <Suspense fallback={<NavLinks active={null} />}>
        <ActiveNavLinks />
      </Suspense>
    </nav>
  )
}
