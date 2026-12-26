// "Recently used" tools, kept only in this browser (no account, nothing sent anywhere).
// Recognition over recall: a returning visitor sees their tools instead of hunting for them again.

import { useSyncExternalStore } from "react"
import { getTool } from "@/lib/tools"

const KEY = "toolbox-recent"
const MAX = 4
const listeners = new Set<() => void>()
let cache: string[] | null = null

/** The list, from memory; `fresh` reads storage again, because another tab may have changed it */
function read(fresh = false): string[] {
  if (cache && !fresh) return cache
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]")
    // only real tool slugs survive: storage can hold anything (old versions, other scripts)
    cache = Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === "string" && !!getTool(s)).slice(0, MAX) : []
  } catch {
    // blocked or broken storage: keep what this tab already knows
    cache ??= []
  }
  return cache
}

/** Puts a tool at the front of the list */
export function rememberTool(slug: string) {
  if (!getTool(slug)) return
  const next = [slug, ...read(true).filter((s) => s !== slug)].slice(0, MAX)
  cache = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // storage full or blocked (private mode): the list just isn't kept
  }
  listeners.forEach((listener) => listener())
}

export function forgetRecentTools() {
  cache = []
  try {
    localStorage.removeItem(KEY)
  } catch {}
  listeners.forEach((listener) => listener())
}

const EMPTY: string[] = []

/** The recent tool slugs, newest first. Empty on the server and on the first render. */
export function useRecentTools(): string[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      // another tab used or cleared a tool: read the list again
      const onStorage = (event: StorageEvent) => {
        if (event.key !== KEY && event.key !== null) return
        read(true)
        listener()
      }
      window.addEventListener("storage", onStorage)
      return () => {
        listeners.delete(listener)
        window.removeEventListener("storage", onStorage)
      }
    },
    read,
    () => EMPTY
  )
}

/** For tests */
export function resetRecentToolsCache() {
  cache = null
}
