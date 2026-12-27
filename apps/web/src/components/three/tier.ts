/**
 * Which 3D the device gets (build spec §6.7). Synchronous: no WebGL context probe, and no three.js
 * import, so the hero can decide before downloading anything.
 * - "none": no WebGL2, 3D turned off this session, Save-Data, a 2G connection, or ≤2 GB of memory;
 * - "lite": a touch screen, ≤4 GB of memory, or a viewport under 1024px;
 * - "full": otherwise.
 * The CPU core count is never used on its own.
 */
export type Tier = "none" | "lite" | "full"

const KEY = "toolbox-3d"

interface NetworkInformationLike {
  saveData?: boolean
  effectiveType?: string
}

function readOff(): boolean {
  try {
    return window.sessionStorage.getItem(KEY) === "off"
  } catch {
    return false
  }
}

export function detectTier(): Tier {
  if (typeof window === "undefined") return "none"
  if (typeof WebGL2RenderingContext === "undefined") return "none"
  if (readOff()) return "none"
  const nav = navigator as Navigator & { connection?: NetworkInformationLike; deviceMemory?: number }
  const conn = nav.connection
  if (conn?.saveData) return "none"
  if (conn?.effectiveType === "2g" || conn?.effectiveType === "slow-2g") return "none"
  const memory = nav.deviceMemory
  if (memory !== undefined && memory <= 2) return "none"
  const coarse = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches
  if (coarse || (memory !== undefined && memory <= 4) || window.innerWidth < 1024) return "lite"
  return "full"
}

/**
 * Turn the WebGL hero off for the rest of this session (no context, context lost, or too slow).
 * `reason` is kept for debugging only.
 */
export function markTierOff(reason?: "no-context" | "lost" | "slow" | string): void {
  try {
    window.sessionStorage.setItem(KEY, "off")
    if (reason) window.sessionStorage.setItem(`${KEY}-reason`, reason)
  } catch {
    // storage blocked: the hero falls back for this page view only
  }
}
