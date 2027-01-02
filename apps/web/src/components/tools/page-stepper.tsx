"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"

/** Previous and next, with "Page 2 of 9" between them */
export function PageStepper({ page, count, onPage }: { page: number; count: number; onPage: (page: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Button variant="outline" size="icon" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft />
      </Button>
      <p className="type-figures text-[0.9375rem]" aria-live="polite">
        Page {page} of {count}
      </p>
      <Button variant="outline" size="icon" aria-label="Next page" disabled={page >= count} onClick={() => onPage(page + 1)}>
        <ChevronRight />
      </Button>
    </div>
  )
}
