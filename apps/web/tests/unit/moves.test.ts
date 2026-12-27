import { describe, expect, it } from "vitest"
import { moves, untouchedTools } from "@/lib/moves"
import { getTool, tools } from "@/lib/tools"

describe("the five moves", () => {
  it("has five moves with unique ids and words for every row", () => {
    expect(moves.map((m) => m.id)).toEqual(["take-apart", "lift-out", "squeeze", "put-together", "re-make"])
    for (const move of moves) {
      expect(move.verb.trim(), move.id).not.toBe("")
      expect(move.sentence.trim(), move.id).not.toBe("")
      expect(move.how.trim(), move.id).not.toBe("")
      expect(move.tools.length, move.id).toBeGreaterThan(0)
    }
  })

  it("names only tools that exist", () => {
    for (const slug of [...moves.flatMap((m) => m.tools), ...untouchedTools]) expect(getTool(slug), slug).toBeDefined()
  })

  it("covers all 35 tools exactly once, counting the two that leave the file as it is", () => {
    const listed = [...moves.flatMap((m) => m.tools), ...untouchedTools]
    expect(listed).toHaveLength(tools.length)
    expect(new Set(listed).size).toBe(listed.length)
    expect([...listed].sort()).toEqual(tools.map((t) => t.slug).sort())
  })
})
