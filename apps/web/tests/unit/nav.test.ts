import { describe, expect, it } from "vitest"
import { activeSection } from "@/lib/nav"

describe("activeSection", () => {
  it("marks the categories page, real categories and real tools as Tools", () => {
    expect(activeSection("/tools")).toBe("tools")
    expect(activeSection("/category/pdf")).toBe("tools")
    expect(activeSection("/tools/merge-pdf")).toBe("tools")
  })

  it("marks About and Privacy as About", () => {
    expect(activeSection("/about")).toBe("about")
    expect(activeSection("/privacy")).toBe("about")
  })

  it("leaves nothing active on the home page", () => {
    expect(activeSection("/")).toBeNull()
  })

  // proxy.ts rewrites these to the 404 page; the server then sees "/__not-found", so the
  // browser must also mark nothing, or React reports a hydration mismatch
  it("leaves nothing active for unknown tools and categories", () => {
    expect(activeSection("/tools/nope")).toBeNull()
    expect(activeSection("/category/nope")).toBeNull()
    expect(activeSection("/category")).toBeNull()
    expect(activeSection("/tools/merge-pdf/extra")).toBeNull()
    expect(activeSection("/__not-found")).toBeNull()
  })
})
