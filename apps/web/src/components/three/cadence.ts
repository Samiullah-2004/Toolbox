// How often this device draws a frame when we give it nothing to do. Phones in a battery-saving mode
// (iPhone Low Power Mode) cap the page at 30 frames a second, and some screens run at 50: a long gap
// between frames then says nothing about how heavy our scene is. The governor needs the difference.

const FRAMES = 8

/** Calls back once with the shortest gap (ms) between a few empty frames. Returns a cancel function. */
export function measureCadence(onResult: (ms: number) => void): () => void {
  let last = 0
  let best = Infinity
  let left = FRAMES
  let raf = requestAnimationFrame(function tick(now: number) {
    // the shortest gap is the screen's own rate: other work on the page can only make gaps longer
    if (last) best = Math.min(best, now - last)
    last = now
    if (left-- > 0) {
      raf = requestAnimationFrame(tick)
      return
    }
    onResult(best)
  })
  return () => cancelAnimationFrame(raf)
}
