"use client"

import { useRouter } from "next/navigation"
import { Play } from "lucide-react"
import type { Chain } from "@/lib/jugaad"
import { startChain } from "@/lib/jugaad-store"

/** Starts a Jugaad chain and opens its first tool */
export function StartChainButton({ chain }: { chain: Chain }) {
  const router = useRouter()
  return (
    <button
      type="button"
      onClick={() => {
        startChain(chain.id)
        router.push(`/tools/${chain.steps[0]}`)
      }}
      className="pressable inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#0a0b1a] px-3.5 py-1.5 text-xs font-semibold text-[var(--marigold)] hover:-translate-y-0.5 hover:shadow-lg"
    >
      <Play className="size-3.5" aria-hidden="true" />
      Start
    </button>
  )
}
