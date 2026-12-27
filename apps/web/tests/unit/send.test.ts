import { afterEach, describe, expect, it, vi } from "vitest"
import { canShareFile, openShareList, whatsappMessageUrl } from "@/lib/send"

const file = new File(["x"], "note.ogg", { type: "audio/ogg" })
afterEach(() => vi.unstubAllGlobals())

describe("sending to WhatsApp", () => {
  it("writes the message safely into the address", () => {
    const url = new URL(whatsappMessageUrl("https://toolbox.test/s/a&b?c=1#d e"))
    expect(url.origin).toBe("https://wa.me")
    expect(url.searchParams.get("text")).toBe("https://toolbox.test/s/a&b?c=1#d e")
  })

  it("only offers the share list when the browser takes this file", () => {
    vi.stubGlobal("navigator", {})
    expect(canShareFile(file)).toBe(false)
    vi.stubGlobal("navigator", { share: () => {}, canShare: (d: ShareData) => d.files?.[0].type === "audio/ogg" })
    expect(canShareFile(file)).toBe(true)
    expect(canShareFile(new File(["x"], "a.zip", { type: "application/zip" }))).toBe(false)
  })

  it("tells closing the list apart from a real problem", async () => {
    const answer = (share: () => Promise<void>) => {
      vi.stubGlobal("navigator", { share })
      return openShareList({ files: [file] })
    }
    expect(await answer(() => Promise.resolve())).toBe("shared")
    expect(await answer(() => Promise.reject(new DOMException("", "AbortError")))).toBe("cancelled")
    expect(await answer(() => Promise.reject(new DOMException("", "NotAllowedError")))).toBe("failed")
  })
})
