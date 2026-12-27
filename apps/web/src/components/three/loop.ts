// The on-demand render loop (§6.7). Nothing renders unless something moves: wake() starts it, each
// frame steps the animation and reports how much changed, and after three still frames it renders
// one last time and sleeps. It never runs while the tab is hidden, the stage is off screen or the
// owner pauses it.

export type PauseReason = "hidden" | "offscreen" | "owner"

export interface RenderLoop {
  /** Ask for frames until the scene settles */
  wake(): void
  setPaused(reason: PauseReason, paused: boolean): void
  readonly running: boolean
  readonly paused: boolean
  stop(): void
}

/**
 * @param frame  advances the scene by dt ms (clamped to ≤ 50) and renders; returns the largest
 *               change of any animated value this frame
 * @param onSample  the raw duration of each frame after the first of a run (for the governor)
 */
export function createLoop(
  frame: (dtMs: number) => number,
  onSample?: (ms: number) => void,
  onSleep?: () => void
): RenderLoop {
  let raf = 0
  let last = 0
  let still = 0
  let fresh = true
  let awake = false
  let stopped = false
  const reasons = new Set<PauseReason>()

  const tick = (now: number) => {
    raf = 0
    const raw = last ? now - last : 16.7
    last = now
    if (!fresh) onSample?.(raw)
    fresh = false
    if (stopped) return
    const delta = frame(Math.min(50, Math.max(0, raw)))
    if (stopped) return
    still = delta < 1e-4 ? still + 1 : 0
    if (still >= 3) {
      // the third still frame was the "one more render"; sleep
      awake = false
      last = 0
      onSleep?.()
      return
    }
    raf = requestAnimationFrame(tick)
  }

  const start = () => {
    if (stopped || raf || reasons.size > 0) return
    last = 0
    still = 0
    fresh = true
    raf = requestAnimationFrame(tick)
  }

  return {
    wake() {
      awake = true
      still = 0
      start()
    },
    setPaused(reason, paused) {
      if (paused) {
        reasons.add(reason)
        if (raf) cancelAnimationFrame(raf)
        raf = 0
        last = 0
      } else if (reasons.delete(reason) && reasons.size === 0 && awake) {
        start()
      }
    },
    get running() {
      return raf !== 0
    },
    get paused() {
      return reasons.size > 0
    },
    /** For good (dispose): no frame runs after this, even from inside a frame */
    stop() {
      stopped = true
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      awake = false
    },
  }
}
