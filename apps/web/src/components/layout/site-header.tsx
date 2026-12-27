import { Logo } from "@/components/brand/logo"
import { CommandSearch } from "@/components/layout/command-search"
import { HeaderShell } from "@/components/layout/header-shell"
import { InstallButton, InstallOffer } from "@/components/layout/install-app"
import { MainNav } from "@/components/layout/main-nav"
import { MobileNav } from "@/components/layout/mobile-nav"
import { MotionOffer, MotionToggle } from "@/components/layout/motion-toggle"
import { ReadingProgress } from "@/components/layout/reading-progress"
import { ThemeToggle } from "@/components/layout/theme-toggle"

/**
 * Total height: 4px band + 64px bar + 1px border = 69px (sticky offsets rely on this). The band is a
 * reading-progress line. Fit on the narrowest phones (logo measured with the real font, 111px):
 * 320px: logo 111 + 24 + search, theme, menu (3 x 44 + 2 x 4) = 275px of the 288px available;
 * 360px: the Motion switch joins, 111 + 24 + 4 x 44 + 3 x 4 = 323px of 328px.
 */
export function SiteHeader() {
  return (
    <HeaderShell>
      <ReadingProgress />
      <div className="container-page flex h-16 items-center gap-2">
        <Logo className="mr-4" />
        <div className="ml-auto hidden md:flex">
          <MainNav />
        </div>
        <div className="ml-auto flex items-center gap-1 md:ml-2">
          <CommandSearch />
          <InstallButton />
          <MotionToggle />
          <ThemeToggle />
          <MobileNav />
          <MotionOffer />
          <InstallOffer />
        </div>
      </div>
    </HeaderShell>
  )
}
