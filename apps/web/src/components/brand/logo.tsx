import Link from "next/link"
import { cn } from "cn"

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      {/* a marigold tile holding Mistri's toolbox in road-black, with a red truck-paint latch */}
      <rect width="32" height="32" rx="9" fill="var(--marigold)" />
      <path
        d="M12.5 11V9.2a1.7 1.7 0 0 1 1.7-1.7h3.6a1.7 1.7 0 0 1 1.7 1.7V11"
        fill="none"
        stroke="var(--road)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <rect x="6" y="11" width="20" height="14" rx="3" fill="var(--road)" />
      <rect x="6" y="16.4" width="20" height="1.4" fill="var(--marigold)" />
      <rect x="14" y="15" width="4" height="4.2" rx="1" fill="var(--fill-pdf)" />
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn(
        "group flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
      aria-label="Toolbox home"
    >
      <LogoMark className="transition-transform duration-300 group-hover:-rotate-6" />
      <span className="font-heading text-xl font-bold tracking-tight">Toolbox</span>
    </Link>
  )
}
