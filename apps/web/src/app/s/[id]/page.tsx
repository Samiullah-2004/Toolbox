import { Suspense } from "react"
import type { Metadata } from "next"
import { SharedFile } from "@/components/tools/server/shared-file"
import { Skeleton } from "@/components/tools/tool-skeleton"

export const metadata: Metadata = {
  title: "Shared file",
  description: "A file someone sent you with Toolbox's Temporary Share Link.",
  // private links: never listed in search engines
  robots: { index: false, follow: false },
}

export default function SharedFilePage() {
  return (
    <main id="main" className="flex flex-1 items-center">
      <div className="container-page flex flex-col items-center pt-[clamp(4rem,2.5rem+5vw,8rem)] pb-20 text-center sm:pb-28">
        <Suspense fallback={<SharedFileFallback />}>
          <SharedFile />
        </Suspense>
      </div>
    </main>
  )
}

/** While the link's details load: the slab's outline and two quiet lines, at the ready state's size */
function SharedFileFallback() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className="flex w-full max-w-md flex-col items-center">
      <Skeleton className="aspect-[3/4] w-40 rounded-xs" />
      <Skeleton className="mt-8 h-9 w-4/5 rounded-sm" />
      <Skeleton className="mt-4 h-5 w-3/5 rounded-sm" />
    </div>
  )
}
