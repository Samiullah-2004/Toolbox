"use client"

import { useRouter } from "next/navigation"
import { Play } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import type { Chain } from "@/lib/jugaad"
import { startChain } from "@/lib/jugaad-store"

/** Starts a chain and opens its first tool */
export function StartChainButton({ chain }: { chain: Chain }) {
  const router = useRouter()
  return (
    <button
      type="button"
      onClick={() => {
        startChain(chain.id)
        router.push(`/tools/${chain.steps[0]}`)
      }}
      aria-label={`Start this chain: ${chain.title}`}
      className={buttonVariants({ size: "default", className: "min-h-11 shrink-0" })}
    >
      <Play aria-hidden="true" />
      Start this chain
    </button>
  )
}
