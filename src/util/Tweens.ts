export type Ease = (t: number) => number

export const easeOut: Ease = (t) => 1 - (1 - t) * (1 - t)
export const easeIn: Ease = (t) => t * t
export const easeInOut: Ease = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t))

interface Target {
  value: number
}

interface Tween {
  target: Target
  from: number
  to: number
  delay: number
  duration: number
  elapsed: number
  /** `from` is read when the delay ends, not when the tween is made. */
  started: boolean
  ease: Ease
  onComplete?: () => void
}

export interface TweenOptions {
  duration?: number
  delay?: number
  ease?: Ease
  onComplete?: () => void
}

/**
 * A minimal tween runner for `{ value }` uniforms, advanced by the render
 * loop, so animation stops whenever rendering does. A new tween on a target
 * replaces the one already running on it.
 */
export class Tweens {
  private active: Tween[] = []

  to(target: Target, to: number, { duration = 0, delay = 0, ease = easeOut, onComplete }: TweenOptions = {}): void {
    this.kill(target)
    this.active.push({ target, from: target.value, to, delay, duration, elapsed: 0, started: false, ease, onComplete })
  }

  kill(target: Target): void {
    this.active = this.active.filter((t) => t.target !== target)
  }

  update(dt: number): void {
    const done: Tween[] = []
    for (const t of this.active) {
      t.elapsed += dt
      const run = t.elapsed - t.delay
      if (run < 0) continue
      if (!t.started) {
        t.started = true
        t.from = t.target.value
      }
      const p = t.duration > 0 ? Math.min(1, run / t.duration) : 1
      t.target.value = t.from + (t.to - t.from) * t.ease(p)
      if (p >= 1) done.push(t)
    }
    if (!done.length) return
    this.active = this.active.filter((t) => !done.includes(t))
    for (const t of done) t.onComplete?.()
  }

  clear(): void {
    this.active = []
  }
}
