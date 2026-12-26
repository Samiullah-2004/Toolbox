import Link from "next/link"
import { Coffee } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { TruckBorder } from "@/components/brand/truck-border"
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
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_repeat(3,1fr)] lg:py-14">
        <div className="space-y-4 sm:col-span-2 lg:col-span-1">
          <Logo />
          <p className="font-heading text-lg font-semibold">Har kaam ka tool, ek hi box mein.</p>
          <p lang="ur" dir="rtl" className="urdu text-left text-xl text-muted-foreground">
            ہر کام کا ٹول، ایک ہی باکس میں
          </p>
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            Free PDF, video, audio and image tools. Most of them run in your browser, so your files stay with
            you.
          </p>
        </div>
        {columns.map((column) => (
          <div key={column.title}>
            <h2 className="mb-3 font-sans text-sm font-semibold tracking-normal">{column.title}</h2>
            <ul className="space-y-2.5">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="link-underline hit-area inline-block text-sm [--hit-y:5px] text-muted-foreground transition-[color,translate,background-size] duration-200 hover:translate-x-0.5 hover:text-foreground"
                    {...(link.href.startsWith("http") && { target: "_blank", rel: "noreferrer" })}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {/* the name, as big as the page is wide */}
      {/* drawn as SVG: it is decoration, not text to read, so it may be faint */}
      <div aria-hidden="true" className="container-page overflow-hidden">
        <svg viewBox="0 0 1000 150" className="block w-full text-foreground/[0.07] select-none">
          <text
            x="0"
            y="172"
            textLength="1000"
            lengthAdjust="spacingAndGlyphs"
            fill="currentColor"
            className="font-heading"
            style={{ fontSize: 236, fontWeight: 800, letterSpacing: "-0.035em" }}
          >
            TOOLBOX
          </text>
        </svg>
      </div>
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
