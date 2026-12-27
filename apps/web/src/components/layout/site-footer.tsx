import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { InstallMenuItem } from "@/components/layout/install-app"
import { MotionSegmented } from "@/components/layout/motion-toggle"
import { ThemeSegmented } from "@/components/layout/theme-toggle"
import { categories, tools } from "@/lib/tools"

export const GITHUB_URL = "https://github.com/Samiullah-2004/Toolbox"

// Every number in the footer is counted from lib/tools.ts, so it can never drift from the site
const TOOL_COUNT = tools.length
const ON_DEVICE = tools.filter((tool) => tool.runsOn === "browser").length
const ON_SERVER = TOOL_COUNT - ON_DEVICE

const siteLinks = [
  { href: "/tools", label: "All tools" },
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy" },
]

const linkRow =
  "flex min-h-11 items-center text-[0.9375rem] text-muted-foreground transition-colors duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:text-foreground"

function CellHeading({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="type-label mb-2 text-ink-3">
      {children}
    </h2>
  )
}

/**
 * The footer is drawn as the title block of an engineering drawing (ISO 7200): one ruled grid that
 * says what the drawing is, who made it and how it was made. Row 1 holds the name and the links;
 * row 2 holds the facts in the figures face, each counted from the tool list. Nothing in it moves
 * or waits for JavaScript; the two settings controls hydrate in place.
 */
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-background">
      <div className="container-page py-10 sm:py-14">
        <div className="hairline-grid sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1.3fr]">
          <div className="p-5 sm:col-span-2 sm:p-6 lg:col-span-1">
            <Logo className="-ml-0.5" />
            <p className="mt-3 max-w-xs text-[0.9375rem] text-foreground">Free file tools. No sign-up, ever.</p>
            <p className="type-figures mt-2 text-muted-foreground">
              {TOOL_COUNT} tools · {ON_DEVICE} on your device
            </p>
          </div>

          <nav aria-labelledby="footer-file-types" className="p-5 sm:p-6">
            <CellHeading id="footer-file-types">File types</CellHeading>
            <ul>
              {categories.map((category) => (
                <li key={category.id}>
                  <Link href={`/category/${category.id}`} className={linkRow}>
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-labelledby="footer-site" className="p-5 sm:p-6">
            <CellHeading id="footer-site">Site</CellHeading>
            <ul>
              {siteLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkRow}>
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <a href={GITHUB_URL} target="_blank" rel="noreferrer" className={`${linkRow} gap-1`}>
                  Source code on GitHub
                  <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            </ul>
            <div className="mt-2 -ml-2">
              <InstallMenuItem />
            </div>
          </nav>

          <div className="p-5 sm:col-span-2 sm:p-6 lg:col-span-1">
            <CellHeading>Settings</CellHeading>
            <div className="space-y-4 sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0 lg:block lg:space-y-4">
              <div>
                <p id="footer-motion" className="mb-1.5 text-[0.9375rem] text-muted-foreground">
                  Motion
                </p>
                <MotionSegmented labelledBy="footer-motion" />
              </div>
              <div>
                <p id="footer-theme" className="mb-1.5 text-[0.9375rem] text-muted-foreground">
                  Theme
                </p>
                <ThemeSegmented labelledBy="footer-theme" />
              </div>
            </div>
          </div>
        </div>

        {/* Row 2 of the title block: the facts, ruled into cells (2 by 2 on a phone) */}
        <ul className="hairline-grid type-figures-lg -mt-px grid-cols-2 text-foreground lg:grid-cols-4">
          <li className="px-5 py-4 sm:px-6">{TOOL_COUNT} tools</li>
          <li className="px-5 py-4 sm:px-6">{ON_DEVICE} on your device</li>
          <li className="px-5 py-4 sm:px-6">{ON_SERVER} on our server</li>
          <li className="px-5 py-4 text-muted-foreground sm:px-6">© 2026 Toolbox. A university project by Sami, made in Pakistan.</li>
        </ul>

        <p className="mt-5 max-w-3xl text-[0.8125rem] leading-relaxed text-ink-3">
          Set in Archivo and Atkinson Hyperlegible. The drawings are real-time 3D made from flat layers in three.js,
          with a still picture when animations are off.
        </p>
      </div>
    </footer>
  )
}
