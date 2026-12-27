// The frame governor (§6.7). It watches frame durations only while the loop runs and steps the
// renderer down when the device can't keep up: first resolution, then flat materials, then the
// still picture. It never steps back up in a session, so the scene can't oscillate.

export type GovernorStep = { kind: "dpr"; dpr: number } | { kind: "basic" } | { kind: "poster" }

const SIZE = 60
const EVERY = 30
const MIN_DPR = 1
/** Flat materials only have to hold about 25 frames a second; under that the still picture is better */
const BASIC_LIMIT = 40
/** A screen slower than this (ms per frame) is not a 60 Hz one: judge the scene against its own rate */
const SLOW_SCREEN = 17.5

export class FrameGovernor {
  private readonly ring = new Float32Array(SIZE)
  private readonly sorted = new Float32Array(SIZE)
  private count = 0
  private head = 0
  private sinceCheck = 0
  private strikes = 0
  private basic = false
  private done = false
  private dpr: number
  private readonly limit: number
  /** ms per frame the screen manages with nothing to draw (see cadence.ts) */
  private cadence = 0
  /** The worst and the last p90 seen, for the harness */
  worst = 0
  lastP90 = 0

  constructor(
    tier: "lite" | "full",
    dpr: number,
    private readonly onStep: (step: GovernorStep) => void
  ) {
    this.limit = tier === "lite" ? 22 : 18
    this.dpr = dpr
  }

  /** What the screen does on its own, so a 30 or 50 fps cap is not mistaken for a slow device */
  setCadence(ms: number) {
    if (Number.isFinite(ms) && ms > 0) this.cadence = ms
  }

  /** Forget the history after a pause, so the first frame after a sleep doesn't count */
  reset() {
    this.count = 0
    this.head = 0
    this.sinceCheck = 0
    this.strikes = 0
  }

  /** One frame's duration in ms (the time since the previous frame of the same run) */
  sample(ms: number) {
    if (this.done) return
    if (ms > this.worst) this.worst = ms
    this.ring[this.head] = ms
    this.head = (this.head + 1) % SIZE
    if (this.count < SIZE) this.count++
    if (++this.sinceCheck < EVERY || this.count < EVERY) return
    this.sinceCheck = 0
    const p90 = this.p90()
    this.lastP90 = p90
    const own = this.cadence > SLOW_SCREEN ? this.cadence * 1.25 : 0
    const over = p90 > Math.max(this.basic ? BASIC_LIMIT : this.limit, own)
    this.strikes = over ? this.strikes + 1 : 0
    if (this.strikes < 2) return
    this.strikes = 0
    this.count = 0
    this.head = 0
    if (this.dpr > MIN_DPR) {
      this.dpr = Math.max(MIN_DPR, this.dpr - 0.25)
      this.onStep({ kind: "dpr", dpr: this.dpr })
    } else if (!this.basic) {
      this.basic = true
      this.onStep({ kind: "basic" })
    } else {
      this.done = true
      this.onStep({ kind: "poster" })
    }
  }

  private p90() {
    const n = this.count
    const s = this.sorted.subarray(0, n)
    s.set(n === SIZE ? this.ring : this.ring.subarray(0, n))
    s.sort()
    return s[Math.min(n - 1, Math.floor(n * 0.9))]
  }
}
