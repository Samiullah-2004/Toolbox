import { describe, expect, it } from "vitest"
import { FrameGovernor, type GovernorStep } from "@/components/three/governor"

function run(frameMs: number, frames: number, cadence?: number) {
  const steps: GovernorStep[] = []
  const governor = new FrameGovernor("lite", 1.5, (step) => steps.push(step))
  if (cadence) governor.setCadence(cadence)
  for (let i = 0; i < frames; i++) governor.sample(frameMs + (i % 3) * 0.2)
  return steps.map((s) => s.kind)
}

describe("FrameGovernor", () => {
  it("keeps the live drawing when the browser itself runs at 30 frames a second", () => {
    expect(run(33.3, 1200, 33.3)).toEqual([])
  })

  it("keeps the live drawing on a 50 Hz screen", () => {
    expect(run(20, 1200, 20)).toEqual([])
  })

  it("steps down, but never to the still picture, when a 60 Hz screen only gets 30", () => {
    expect(run(33.3, 1200, 16.7)).toEqual(["dpr", "dpr", "basic"])
  })

  it("ends on the still picture when the device really can't keep up", () => {
    expect(run(60, 1200, 16.7).at(-1)).toBe("poster")
    expect(run(90, 1200, 33.3).at(-1)).toBe("poster")
  })

  it("leaves a smooth device alone", () => {
    expect(run(16.7, 1200, 16.7)).toEqual([])
  })
})
