import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import { Toaster } from "@/components/ui/sonner"
import { BackToTop } from "@/components/layout/back-to-top"
import { MotionProvider } from "@/components/motion/motion-provider"
import { ServiceWorker } from "@/components/layout/service-worker"
import { SiteFooter } from "@/components/layout/site-footer"
import { SiteHeader } from "@/components/layout/site-header"
import { ThemeScript } from "@/components/layout/theme-script"
import "./globals.css"

// The fonts are part of the site (src/app/fonts, SIL Open Font License; built by scripts/build-fonts.mjs),
// so it never waits on a font service: it builds and works offline, for example on a classroom
// network that drops. The variables are --ff-*, never --font-*, because globals.css maps them into
// Tailwind's --font-* theme keys (a next/font variable named --font-display would refer to itself).

// Archivo, subset to its normal-to-expanded widths and medium-to-extra-bold weights: headings only
const display = localFont({
  src: "./fonts/Archivo-Display.woff2",
  variable: "--ff-display",
  weight: "500 800",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "100% 125%" }],
})

// Atkinson Hyperlegible Next: the text face, drawn for low-vision readers
const text = localFont({
  src: "./fonts/AtkinsonHyperlegibleNext-Variable.woff2",
  variable: "--ff-text",
  weight: "200 800",
  display: "swap",
})

// Atkinson Hyperlegible Mono: sizes, counts and file facts. Not preloaded: no first view needs it early
const figures = localFont({
  src: "./fonts/AtkinsonHyperlegibleMono-Variable.woff2",
  variable: "--ff-figures",
  weight: "200 800",
  display: "swap",
  preload: false,
})

export const metadata: Metadata = {
  title: {
    default: "Toolbox: Free PDF, Video, Audio and Image Tools",
    template: "%s | Toolbox",
  },
  description:
    "Merge, compress, convert and fix PDFs, videos, audio and photos for free. Most tools run in your browser, so your files never leave your device.",
  applicationName: "Toolbox",
  keywords: ["merge pdf", "compress pdf", "video to mp3", "heic to jpg", "image to text", "passport photo", "free tools"],
  authors: [{ name: "Sami" }],
  // installed on an iPhone or iPad from "Add to Home Screen": opens full screen, named "Toolbox"
  appleWebApp: { capable: true, title: "Toolbox", statusBarStyle: "default" },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#EFEFEB" },
    { media: "(prefers-color-scheme: dark)", color: "#111110" },
  ],
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      // the theme script adds the "dark" class before React hydrates
      suppressHydrationWarning
      // keeps CSS smooth scrolling for in-page links, but jumps instantly on route changes
      data-scroll-behavior="smooth"
      className={`${display.variable} ${text.variable} ${figures.variable} h-full antialiased`}
    >
      <head>
        <ThemeScript />
      </head>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <noscript>
          <p className="bg-warning/20 px-4 py-3 text-center text-sm">
            Toolbox&apos;s tools need JavaScript, which is turned off in this browser. Turn it on in your browser&apos;s
            settings to use them; you can still read every page.
          </p>
        </noscript>
        <ServiceWorker />
        <MotionProvider>
          <SiteHeader />
          {children}
          <SiteFooter />
          <BackToTop />
        </MotionProvider>
        <Toaster position="bottom-center" />
      </body>
    </html>
  )
}
