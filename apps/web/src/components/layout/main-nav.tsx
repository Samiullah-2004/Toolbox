"use client"

import { Suspense, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { m } from "motion/react"
import { cn } from "cn"
import { activeSection } from "@/lib/nav"

type NavId = "tools" | "about" | "privacy"

// Three links, not nine: the categories live on the Tools page (Hick-Hyman law)
const items: { id: NavId; href: string; label: string }[] = [
  { id: "tools", href: "/tools", label: "Tools" },
  { id: "about", href: "/about", label: "About" },
  { id: "privacy", href: "/privacy", label: "Privacy" },
]

/** lib/nav.ts groups About and Privacy into one section; the header shows them as two links */
function activeItem(pathname: string): NavId | null {
  const section = activeSection(pathname)
  if (section === "tools") return "tools"
  if (section === "about") return pathname.split("/")[1] === "privacy" ? "privacy" : "about"
  return null
}

function NavLinks({ active }: { active: NavId | null }) {
  // A soft pill slides to whichever link the mouse or keyboard is on
  const [hovered, setHovered] = useState<NavId | null>(null)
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
    <ul className="flex items-center gap-0.5" onMouseLeave={() => setHovered(null)}>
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
                "relative isolate flex h-11 items-center rounded-sm px-3 text-[0.9375rem] font-semibold whitespace-nowrap text-muted-foreground",
                "transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:text-foreground",
                isActive && "text-foreground"
              )}
            >
              {hovered === item.id && <m.span layoutId="nav-hover" aria-hidden="true" className="absolute inset-0 -z-10 rounded-sm bg-hover" />}
              {item.label}
              {isActive && (
                // 2px ink line that sits on the header's bottom border (the bar is 64px, the link 44px)
                <m.span
                  layoutId="nav-active"
                  aria-hidden="true"
                  className="absolute inset-x-3 -bottom-[11px] h-0.5 bg-foreground"
                  initial={grow ? { scaleX: 0, opacity: 0 } : false}
                  animate={{ scaleX: 1, opacity: 1 }}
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
  return <NavLinks active={activeItem(usePathname())} />
}

export function MainNav() {
  return (
    <nav aria-label="Main">
      {/* The links render right away; the underline appears once the current page is known */}
      <Suspense fallback={<NavLinks active={null} />}>
        <ActiveNavLinks />
      </Suspense>
    </nav>
  )
}
