import { getTool, isCategoryId } from "@/lib/tools"

export type Section = "tools" | "how" | "about"

/**
 * Which link the current page belongs to: every category and tool page is part of "Tools".
 * Only real names count. proxy.ts rewrites unknown ones (/tools/nope) to the 404 page, so the
 * server renders "/__not-found" while the browser still shows "/tools/nope"; checking the name
 * keeps both sides on "nothing active" and avoids a hydration mismatch.
 */
export function activeSection(pathname: string): Section | null {
  const [, section, name, ...rest] = pathname.split("/")
  if (section === "tools" && name === undefined) return "tools"
  if (rest.length === 0 && ((section === "tools" && name && getTool(name)) || (section === "category" && name && isCategoryId(name)))) return "tools"
  if (section === "about" || section === "privacy") return "about"
  return null
}
