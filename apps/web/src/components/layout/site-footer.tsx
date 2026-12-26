import Link from "next/link"
import { Coffee } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { TruckBorder } from "@/components/brand/truck-border"
import { FooterWordmark } from "@/components/layout/footer-wordmark"
import { Stagger, StaggerItem } from "@/components/motion/reveal"
import { categories, popularTools } from "@/lib/tools"

export const GITHUB_URL = "https://github.com/Samiullah-2004/Toolbox"

const columns = [
  {
    title: "Popular tools",
    links: popularTools.slice(0, 6).map((t) => ({ href: `/tools/${t.slug}`, label: t.name })),
  },
  {
    title: "Categories",
    links: categories.map((c) => ({ href: `/category/${c.id}`, label: c.name })),
  },
  {
    title: "Toolbox",
    links: [
      { href: "/tools", label: "All categories" },
      { href: "/#how", label: "How it works" },
      { href: "/#faq", label: "FAQ" },
      { href: "/about", label: "About Toolbox" },
      { href: "/privacy", label: "Privacy" },
      { href: GITHUB_URL, label: "Source code on GitHub" },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-muted/40">
      <TruckBorder id="footer" />
      {/* the columns rise in one after another the first time the footer comes into view */}
      <Stagger gap={90} className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_repeat(3,1fr)] lg:py-14">
        <StaggerItem className="space-y-4 sm:col-span-2 lg:col-span-1">
          <Logo />
          <p className="font-heading text-lg font-semibold">Every file tool, in one box.</p>
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            Free PDF, video, audio and image tools. Most of them run in your browser, so your files stay with
            you.
          </p>
        </StaggerItem>
        {columns.map((column) => (
          <StaggerItem key={column.title}>
            <h2 className="mb-3 font-sans text-sm font-semibold tracking-normal">{column.title}</h2>
            <ul className="space-y-2.5">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="link-underline hit-area inline-block text-sm [--hit-y:5px] text-muted-foreground transition-[color,translate,background-size] duration-200 hover:text-foreground motion-safe:hover:translate-x-0.5"
                    {...(link.href.startsWith("http") && { target: "_blank", rel: "noreferrer" })}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </StaggerItem>
        ))}
      </Stagger>
      {/* the name, as big as the page is wide; its letters rise when the footer comes into view */}
      <FooterWordmark />
      <div className="border-t">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; 2026 Toolbox. A university project by Sami.</p>
          <p className="group flex items-center gap-1.5">
            Made with <Coffee className="size-3.5 text-primary group-hover:animate-nudge" aria-label="chai" /> in Pakistan
          </p>
        </div>
      </div>
    </footer>
  )
}
