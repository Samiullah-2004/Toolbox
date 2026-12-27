import { toolsInCategory, type CategoryId } from "@/lib/tools"

/** How many tools a category has, and where they run. Always computed from lib/tools.ts. */
export function categoryCounts(id: CategoryId) {
  const list = toolsInCategory(id)
  const onDevice = list.filter((t) => t.runsOn === "browser").length
  return { total: list.length, onDevice, onServer: list.length - onDevice }
}

const tools = (n: number) => `${n} ${n === 1 ? "tool" : "tools"}`

/** The /tools cell line: "11 tools · 4 on your device" */
export function shortCountLine(id: CategoryId) {
  const { total, onDevice } = categoryCounts(id)
  if (onDevice === total) return `${tools(total)} · all on your device`
  if (onDevice === 0) return `${tools(total)} · on our server`
  return `${tools(total)} · ${onDevice} on your device`
}

/** The category header line: "11 tools · 4 on your device · 7 on our server" */
export function fullCountLine(id: CategoryId) {
  const { total, onDevice, onServer } = categoryCounts(id)
  if (onDevice === total) return `${tools(total)} · all on your device`
  if (onServer === total) return `${tools(total)} · all on our server`
  return `${tools(total)} · ${onDevice} on your device · ${onServer} on our server`
}
