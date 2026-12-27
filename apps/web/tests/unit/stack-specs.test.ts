import { describe, expect, it } from "vitest"
import {
  aboutStack,
  categoryStacks,
  deviceStack,
  layerForTool,
  notFoundStack,
  QR_MATRIX,
  QR_SIZE,
  serverStack,
  toolOutcome,
  type StackSpec,
} from "@/components/stack/specs"
import { faceSvg, type FaceVariant } from "@/components/stack/faces"
import { SHAPE_SIZE } from "@/components/stack/pose"
import { categories, tools } from "@/lib/tools"

const slugs = new Set(tools.map((t) => t.slug))
const allSpecs: StackSpec[] = [...Object.values(categoryStacks), aboutStack, notFoundStack, deviceStack, serverStack]

function referencedSlugs(spec: StackSpec) {
  const out: string[] = [...(spec.allTools ?? [])]
  for (const l of spec.layers) {
    out.push(...l.tools)
    if (l.noteTool) out.push(l.noteTool)
  }
  return out
}

describe("stack specs", () => {
  it("has one drawing per category", () => {
    expect(Object.keys(categoryStacks).sort()).toEqual(categories.map((c) => c.id).sort())
  })

  it("only names tools that exist", () => {
    for (const spec of allSpecs) for (const slug of referencedSlugs(spec)) expect(slugs, `${spec.id}: ${slug}`).toContain(slug)
    for (const slug of Object.keys(toolOutcome)) expect(slugs, `toolOutcome: ${slug}`).toContain(slug)
  })

  it("finds a layer for every tool a category drawing names", () => {
    for (const spec of Object.values(categoryStacks)) {
      for (const slug of referencedSlugs(spec)) {
        const hit = layerForTool(slug)
        expect(hit, slug).not.toBeNull()
        const tool = tools.find((t) => t.slug === slug)!
        expect(hit!.category).toBe(tool.category)
        if (hit!.index !== "all") expect(hit!.index).toBeLessThan(categoryStacks[tool.category].layers.length)
      }
    }
    expect(layerForTool("not-a-tool")).toBeNull()
  })

  it("keeps every drawing's active layer and shares in range", () => {
    for (const spec of allSpecs) {
      expect(spec.active, spec.id).toBeGreaterThanOrEqual(0)
      expect(spec.active, spec.id).toBeLessThan(spec.layers.length)
      for (const l of spec.layers) {
        expect(l.share).toBeGreaterThanOrEqual(0)
        expect(l.share).toBeLessThanOrEqual(1)
        expect(SHAPE_SIZE[l.shape]).toBeDefined()
      }
      expect(new Set(spec.layers.map((l) => l.id)).size).toBe(spec.layers.length)
    }
  })

  it("writes the counts from lib/tools.ts", () => {
    const onDevice = tools.filter((t) => t.runsOn === "browser").length
    const onServer = tools.filter((t) => t.runsOn === "server").length
    expect(onDevice + onServer).toBe(tools.length)
    const browser = aboutStack.layers.find((l) => l.id === "your-browser")!
    const server = aboutStack.layers.find((l) => l.id === "our-server")!
    expect(browser.detail).toBe(`${onDevice} tools run here, using ffmpeg.wasm, pdf.js and small AI models`)
    expect(server.detail).toBe(`${onServer} heavier tools. Files are deleted on their own.`)
    // no other drawing types a count of tools
    for (const spec of [deviceStack, serverStack, notFoundStack]) {
      for (const l of spec.layers) expect(`${l.name} ${l.detail ?? ""}`).not.toMatch(/\b\d+ tools?\b/)
    }
  })

  it("holds a 25 × 25 QR code with its three finder patterns", () => {
    expect(QR_SIZE).toBe(25)
    expect(QR_MATRIX).toMatch(/^[01]{625}$/)
    const at = (r: number, c: number) => QR_MATRIX[r * 25 + c]
    for (const [r0, c0] of [
      [0, 0],
      [0, 18],
      [18, 0],
    ]) {
      expect(at(r0, c0 + 3)).toBe("1")
      expect(at(r0 + 1, c0 + 1)).toBe("0")
      expect(at(r0 + 3, c0 + 3)).toBe("1")
    }
  })
})

describe("faces", () => {
  const faceIds = new Set(allSpecs.flatMap((s) => s.layers.map((l) => l.face)))
  faceIds.add("file-type")
  faceIds.add("qr")

  it("draws shapes only, the same every time", () => {
    for (const variant of ["paper-light", "paper-dark"] as FaceVariant[]) {
      for (const id of faceIds) {
        const a = faceSvg(id, variant, 300, 424)
        expect(a, id).toMatch(/^<svg /)
        expect(a, id).not.toMatch(/<text|<script|<image|<foreignObject|href=|on[a-z]+=/i)
        expect(faceSvg(id, variant, 300, 424)).toBe(a)
      }
    }
  })
})
