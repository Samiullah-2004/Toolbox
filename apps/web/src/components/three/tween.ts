// Time-based animation for the WebGL stack: cubic-bezier easing (the same curves as the CSS motion
// tokens), a damped spring, exponential damping and one small scalar animator that does all three.
// No three.js import, and nothing here allocates once a Scalar exists, so the render loop can step
// dozens of them every frame for free.

export type Ease = (t: number) => number

/**
 * A CSS cubic-bezier(x1, y1, x2, y2) as a function of progress. Newton–Raphson with a bisection
 * fallback, the method browsers use, so a WebGL move and a CSS transition on the same token match.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx

  const solveT = (x: number) => {
    let t = x
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x
      if (Math.abs(err) < 1e-6) return t
      const d = slopeX(t)
      if (Math.abs(d) < 1e-6) break
      t -= err / d
    }
    let lo = 0
    let hi = 1
    t = x
    for (let i = 0; i < 30; i++) {
      const v = sampleX(t)
      if (Math.abs(v - x) < 1e-6) return t
      if (x > v) lo = t
      else hi = t
      t = (lo + hi) / 2
    }
    return t
  }

  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    return sampleY(solveT(x))
  }
}

/** The motion tokens of globals.css (§3.4) */
export const ease = {
  linear: ((t: number) => t) as Ease,
  ui: cubicBezier(0.2, 0, 0.38, 0.9),
  enter: cubicBezier(0.16, 1, 0.3, 1),
  move: cubicBezier(0.65, 0, 0.35, 1),
  exit: cubicBezier(0.2, 0, 1, 0.9),
}

/** Frame-rate independent exponential approach (the same formula as three's MathUtils.damp) */
export function damp(current: number, target: number, lambda: number, dtSeconds: number) {
  return current + (target - current) * (1 - Math.exp(-lambda * dtSeconds))
}

/** The drag-release spring: ω 12.6 rad/s, ζ 0.75, about 3% overshoot. The only bounce on the site. */
export const RELEASE_SPRING = { omega: 12.6, zeta: 0.75 }
/** Keyboard and programmatic moves: the same stiffness, critically damped */
export const PROGRAM_SPRING = { omega: 12.6, zeta: 1 }

// Plain numbers rather than an enum, so every transpiler treats them the same
const Mode = { Idle: 0, Tween: 1, Spring: 2, Damp: 3 } as const
type Mode = (typeof Mode)[keyof typeof Mode]

/**
 * One animated number. It can tween (duration + easing + delay), spring (a = −ω²(x − target) − 2ζωv,
 * semi-implicit Euler in ≤ 4 ms sub-steps) or damp toward a target, and can switch between them
 * mid-flight without a jump, because each mode starts from the current value and velocity.
 */
export class Scalar {
  value: number
  target: number
  velocity = 0
  private mode: Mode = Mode.Idle
  private from = 0
  private elapsed = 0
  private delay = 0
  private duration = 1
  private easing: Ease = ease.linear
  private omega = 12.6
  private zeta = 1
  private lambda = 8

  constructor(value = 0) {
    this.value = value
    this.target = value
  }

  get moving() {
    return this.mode !== Mode.Idle
  }

  /** Jump straight to a value and stop */
  snap(value: number) {
    this.value = value
    this.target = value
    this.velocity = 0
    this.mode = Mode.Idle
  }

  /** Jump to the current target (calm mode, poster frames) */
  finish() {
    this.snap(this.target)
  }

  tweenTo(to: number, durationMs: number, easing: Ease, delayMs = 0) {
    if (durationMs <= 0 && delayMs <= 0) {
      this.snap(to)
      return
    }
    this.from = this.value
    this.target = to
    this.elapsed = 0
    this.delay = Math.max(0, delayMs)
    this.duration = Math.max(1, durationMs)
    this.easing = easing
    this.velocity = 0
    this.mode = Mode.Tween
  }

  springTo(to: number, omega: number, zeta: number) {
    this.target = to
    this.omega = omega
    this.zeta = zeta
    this.mode = Mode.Spring
  }

  dampTo(to: number, lambda: number) {
    this.target = to
    this.lambda = lambda
    if (this.mode !== Mode.Damp) this.velocity = 0
    this.mode = Mode.Damp
  }

  /** Advances by dt milliseconds. Returns |Δvalue| for the loop's settle test. */
  step(dtMs: number): number {
    const before = this.value
    switch (this.mode) {
      case Mode.Idle:
        return 0
      case Mode.Tween: {
        this.elapsed += dtMs
        const t = (this.elapsed - this.delay) / this.duration
        if (t <= 0) return 0
        if (t >= 1) {
          this.value = this.target
          this.mode = Mode.Idle
        } else {
          this.value = this.from + (this.target - this.from) * this.easing(t)
        }
        break
      }
      case Mode.Spring: {
        let remaining = dtMs / 1000
        const w = this.omega
        const z = this.zeta
        while (remaining > 0) {
          const h = Math.min(remaining, 0.004)
          const a = -w * w * (this.value - this.target) - 2 * z * w * this.velocity
          this.velocity += a * h
          this.value += this.velocity * h
          remaining -= h
        }
        if (Math.abs(this.value - this.target) < 1e-4 && Math.abs(this.velocity) < 1e-3) {
          this.value = this.target
          this.velocity = 0
          this.mode = Mode.Idle
        }
        break
      }
      case Mode.Damp: {
        this.value = damp(this.value, this.target, this.lambda, dtMs / 1000)
        if (Math.abs(this.value - this.target) < 1e-4) {
          this.value = this.target
          this.mode = Mode.Idle
        }
        break
      }
    }
    return Math.abs(this.value - before)
  }
}
