/** Maps progress from 0 to 1 onto eased progress from 0 to 1. */
export type Ease = (t: number) => number

/** Fast start, gentle stop. */
export const easeOut: Ease = (t) => 1 - (1 - t) * (1 - t)
/** Gentle start, fast stop. */
export const easeIn: Ease = (t) => t * t
/** Gentle at both ends. */
export const easeInOut: Ease = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t))

/** Anything with a numeric `value`, such as a three.js uniform. */
export interface TweenTarget {
  value: number
}

/** How a tween runs. */
export interface TweenOptions {
  /** Seconds from start to end. 0 jumps straight to the end. */
  duration?: number
  /** Seconds to wait before starting. */
  delay?: number
  ease?: Ease
  /** Runs once the end value is written. It may start new tweens. */
  onComplete?: () => void
}

interface Tween {
  readonly target: TweenTarget
  readonly to: number
  readonly delay: number
  readonly duration: number
  readonly ease: Ease
  readonly onComplete: (() => void) | undefined
  /** Read when the delay ends, not when the tween is made. */
  from: number
  /** Seconds since the tween was made, delay included. */
  elapsed: number
  started: boolean
}

/**
 * A minimal tween runner for `{ value }` uniforms, advanced by the render
 * loop, so animation stops whenever rendering does. A new tween on a target
 * replaces the one already running on it. `update` allocates nothing.
 */
export class Tweens {
  private readonly active: Tween[] = []
  /** Reused each frame for the tweens that just ended. */
  private readonly finished: Tween[] = []

  /** Animates `target.value` to `to`. */
  to(target: TweenTarget, to: number, { duration = 0, delay = 0, ease = easeOut, onComplete }: TweenOptions = {}): void {
    this.kill(target)
    this.active.push({ target, to, delay, duration, ease, onComplete, from: target.value, elapsed: 0, started: false })
  }

  /** Stops the tween on `target`, leaving its value where it is. */
  kill(target: TweenTarget): void {
    const active = this.active
    // A target has at most one tween, so stop at the first match.
    for (let i = 0; i < active.length; i++) {
      if (active[i].target !== target) continue
      active.splice(i, 1)
      return
    }
  }

  /** Advances every tween by `dt` seconds. */
  update(dt: number): void {
    const { active, finished } = this
    if (active.length === 0) return
    // Compacts in place: survivors shift down over the tweens that ended.
    let kept = 0
    for (let i = 0; i < active.length; i++) {
      const t = active[i]
      t.elapsed += dt
      const run = t.elapsed - t.delay
      if (run >= 0) {
        if (!t.started) {
          t.started = true
          t.from = t.target.value
        }
        const p = t.duration > 0 ? Math.min(1, run / t.duration) : 1
        t.target.value = t.from + (t.to - t.from) * t.ease(p)
        if (p === 1) {
          finished.push(t)
          continue
        }
      }
      active[kept++] = t
    }
    active.length = kept
    if (finished.length === 0) return
    // Callbacks run last, once the list is settled, because they often start new tweens.
    for (let i = 0; i < finished.length; i++) finished[i].onComplete?.()
    finished.length = 0
  }

  /** Stops every tween. */
  clear(): void {
    this.active.length = 0
    this.finished.length = 0
  }
}
