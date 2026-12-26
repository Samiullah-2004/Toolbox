"use client"

import { useEffect } from "react"
import { rememberTool } from "@/lib/recent-tools"

/** Adds the open tool to "Recently used" (kept only in this browser) */
export function RememberTool({ slug }: { slug: string }) {
  useEffect(() => {
    rememberTool(slug)
  }, [slug])
  return null
}
