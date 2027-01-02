import { describe, expect, it } from "vitest"
import { coverScale, drawTurned, frameOf, largestBox, moveBox, resizeBox, sizeBox, turn, unturned, wholePixels, type Box, type Handle } from "@/lib/image/crop"

const frame = { width: 400, height: 300 }
const box: Box = { x: 100, y: 100, w: 100, h: 50 }
const inside = (b: Box) => b.x >= -1e-6 && b.y >= -1e-6 && b.x + b.w <= frame.width + 1e-6 && b.y + b.h <= frame.height + 1e-6

describe("the crop box", () => {
  it("starts as the largest box of the chosen shape, in the middle", () => {
    expect(largestBox(frame, null)).toEqual({ x: 0, y: 0, w: 400, h: 300 })
    expect(largestBox(frame, 1)).toEqual({ x: 50, y: 0, w: 300, h: 300 })
  })
  it("moves, but never out of the picture", () => {
    expect(moveBox(box, 1000, -1000, frame)).toEqual({ ...box, x: 300, y: 0 })
  })
  it("grows from the dragged corner while the opposite one stays", () => {
    expect(resizeBox(box, "se", 20, 30, null, frame)).toEqual({ x: 100, y: 100, w: 120, h: 80 })
    expect(resizeBox(box, "nw", -20, -30, null, frame)).toEqual({ x: 80, y: 70, w: 120, h: 80 })
    expect(resizeBox(box, "e", 20, 99, null, frame)).toEqual({ ...box, w: 120 })
  })
  it("keeps its shape and stays inside, whichever side is dragged and however far", () => {
    for (const handle of ["n", "s", "e", "w", "ne", "nw", "se", "sw"] as Handle[])
      for (const [dx, dy] of [[900, 900], [-900, -900], [900, -900], [13, -7]])
        for (const ratio of [2, null]) {
          const next = resizeBox(box, handle, dx, dy, ratio, frame)
          expect(inside(next), `${handle} ${dx} ${dy} ${JSON.stringify(next)}`).toBe(true)
          expect(next.w).toBeGreaterThanOrEqual(15.9)
          if (ratio) expect(next.w / next.h).toBeCloseTo(2)
        }
  })
  it("takes a typed size, as far as the picture allows", () => {
    expect(sizeBox(box, "w", 200, null, frame)).toEqual({ x: 50, y: 100, w: 200, h: 50 })
    const wide = sizeBox(box, "w", 5000, 2, frame)
    expect(wide).toEqual({ x: 0, y: 25, w: 400, h: 200 })
  })
  it("is saved in whole pixels inside the picture", () => {
    expect(wholePixels({ x: 99.6, y: 0.4, w: 300.4, h: 299.7 }, frame)).toEqual({ x: 100, y: 0, w: 300, h: 300 })
  })
})

describe("turning a picture", () => {
  /** where a point of the picture ends up in the frame */
  function where(turned: typeof unturned, px: number, py: number) {
    let matrix = [1, 0, 0, 1, 0, 0]
    const times = ([a, b, c, d, e, f]: number[]) => {
      const [A, B, C, D, E, F] = matrix
      matrix = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F]
    }
    let at = { x: 0, y: 0 }
    drawTurned(
      {
        save() {},
        restore() {},
        translate: (x: number, y: number) => times([1, 0, 0, 1, x, y]),
        rotate: (r: number) => times([Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]),
        scale: (x: number, y: number) => times([x, 0, 0, y, 0, 0]),
        drawImage: (_: unknown, x: number, y: number) => {
          const [A, B, C, D, E, F] = matrix
          at = { x: Math.round(A * (x + px) + C * (y + py) + E), y: Math.round(B * (x + px) + D * (y + py) + F) }
        },
      } as never,
      frame as never,
      turned
    )
    return at
  }

  it("swaps the sides on a quarter turn", () => {
    expect(frameOf(frame, turn(unturned, 1))).toEqual({ width: 300, height: 400 })
    // turned right, the top left corner becomes the top right one
    expect(where(turn(unturned, 1), 0, 0)).toEqual({ x: 300, y: 0 })
    expect(where(turn(unturned, -1), 0, 0)).toEqual({ x: 0, y: 400 })
  })
  it("turns a mirrored picture the way it looks on screen", () => {
    const mirrored = { ...unturned, flipX: true }
    expect(where(mirrored, 0, 0)).toEqual({ x: 400, y: 0 })
    // the corner is now at the top right; turned right, it goes to the bottom right
    expect(where(turn(mirrored, 1), 0, 0)).toEqual({ x: 300, y: 400 })
  })
  it("grows a tilted picture just enough to hide the empty corners", () => {
    expect(coverScale(frame, 0)).toBe(1)
    const tilted = { ...unturned, tilt: 10 }
    for (const [x, y] of [[0, 0], [400, 0], [0, 300], [400, 300]]) {
      const at = where(tilted, x, y)
      expect(at.x <= 0 || at.x >= 400 || at.y <= 0 || at.y >= 300).toBe(true)
    }
  })
})
