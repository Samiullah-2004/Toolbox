import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { forgetRecentTools, rememberTool, resetRecentToolsCache } from "@/lib/recent-tools"

/** A tiny stand-in for the browser's localStorage */
function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    data,
  }
}

const stored = (storage: ReturnType<typeof fakeStorage>) => JSON.parse(storage.data.get("toolbox-recent") ?? "[]")

describe("recently used tools", () => {
  beforeEach(() => resetRecentToolsCache())
  afterEach(() => vi.unstubAllGlobals())

  it("keeps the newest first, without repeats, and at most 4", () => {
    const storage = fakeStorage()
    vi.stubGlobal("localStorage", storage)
    for (const slug of ["merge-pdf", "compress-pdf", "merge-pdf", "qr-code", "heic-to-jpg", "trim-video"]) rememberTool(slug)
    expect(stored(storage)).toEqual(["trim-video", "heic-to-jpg", "qr-code", "merge-pdf"])
  })

  it("keeps what another tab saved instead of writing over it", () => {
    const storage = fakeStorage()
    vi.stubGlobal("localStorage", storage)
    rememberTool("merge-pdf")
    // a second tab adds a tool while this one still holds the old list in memory
    storage.setItem("toolbox-recent", JSON.stringify(["qr-code", "merge-pdf"]))
    rememberTool("trim-video")
    expect(stored(storage)).toEqual(["trim-video", "qr-code", "merge-pdf"])
  })

  it("ignores tools that don't exist and junk left in storage", () => {
    const storage = fakeStorage({ "toolbox-recent": JSON.stringify(["merge-pdf", "no-such-tool", 42, null]) })
    vi.stubGlobal("localStorage", storage)
    rememberTool("not-a-tool")
    rememberTool("qr-code")
    expect(stored(storage)).toEqual(["qr-code", "merge-pdf"])
  })

  it("survives broken JSON and storage that is blocked (private mode)", () => {
    vi.stubGlobal("localStorage", fakeStorage({ "toolbox-recent": "{not json" }))
    expect(() => rememberTool("merge-pdf")).not.toThrow()
    resetRecentToolsCache()
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("SecurityError")
      },
      setItem: () => {
        throw new Error("QuotaExceededError")
      },
      removeItem: () => {
        throw new Error("SecurityError")
      },
    })
    expect(() => rememberTool("merge-pdf")).not.toThrow()
    expect(() => forgetRecentTools()).not.toThrow()
  })

  it("can be cleared", () => {
    const storage = fakeStorage()
    vi.stubGlobal("localStorage", storage)
    rememberTool("merge-pdf")
    forgetRecentTools()
    expect(storage.data.has("toolbox-recent")).toBe(false)
  })
})
