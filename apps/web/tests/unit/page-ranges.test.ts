import { describe, expect, it } from "vitest"
import { formatPageRanges, parsePageRanges } from "@/lib/pdf/page-ranges"

describe("parsePageRanges: what people type for pages", () => {
  it("reads single pages, ranges and lists", () => {
    expect(parsePageRanges("1-3, 5", 10)).toEqual([1, 2, 3, 5])
    expect(parsePageRanges("7", 10)).toEqual([7])
  })

  it("forgives spaces, en dashes, the word 'to' and semicolons", () => {
    expect(parsePageRanges(" 1 – 3 ;5 to 6 ", 10)).toEqual([1, 2, 3, 5, 6])
  })

  it("understands open ranges", () => {
    expect(parsePageRanges("8-", 10)).toEqual([8, 9, 10])
    expect(parsePageRanges("-2", 10)).toEqual([1, 2])
  })

  it("lets a range run past the end, and ignores repeats", () => {
    expect(parsePageRanges("8-20", 10)).toEqual([8, 9, 10])
    expect(parsePageRanges("2, 2, 1-2", 5)).toEqual([1, 2])
  })

  it.each(["0", "11", "12-", "3-1", "abc", "1..3", "-", "1-2-3"])("treats %j as a mistake for a 10-page file", (input) => {
    expect(parsePageRanges(input, 10)).toBeNull()
  })

  it("reads an empty box as no pages chosen (not a typo)", () => {
    expect(parsePageRanges("", 10)).toEqual([])
    expect(parsePageRanges(" , ", 10)).toEqual([])
  })
})

describe("formatPageRanges: pages back into text", () => {
  it("joins neighbours into ranges", () => {
    expect(formatPageRanges([1, 2, 3, 5, 7, 8])).toBe("1-3, 5, 7-8")
  })

  it("sorts and removes repeats", () => {
    expect(formatPageRanges([5, 1, 2, 2])).toBe("1-2, 5")
    expect(formatPageRanges([])).toBe("")
  })

  it("is the opposite of parsePageRanges", () => {
    const pages = [1, 2, 4, 6, 7, 8, 12]
    expect(parsePageRanges(formatPageRanges(pages), 12)).toEqual(pages)
  })
})
