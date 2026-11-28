import { Suspense } from "react"
import type { Metadata } from "next"
import { SharedFile } from "@/components/tools/server/shared-file"

export const metadata: Metadata = {
  title: "Shared file",
  description: "A file someone sent you with Toolbox's Temporary Share Link.",
  // private links: never listed in search engines
  robots: { index: false, follow: false },
}

export default function SharedFilePage() {
  return (
    <main id="main" className="flex flex-1 items-center">
      <div className="container-page flex flex-col items-center py-16 text-center sm:py-24">
        <Suspense fallback={<div className="h-72 w-full max-w-md animate-pulse rounded-3xl border bg-card" role="status" aria-busy="true" aria-label="Loading" />}>
          <SharedFile />
        </Suspense>
      </div>
    </main>
  )
}
