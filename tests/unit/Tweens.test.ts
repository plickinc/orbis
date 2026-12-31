import { describe, expect, it, vi } from 'vitest'
import { easeIn, easeInOut, easeOut, Tweens } from '../../src/util/Tweens'

const linear = (t: number) => t

describe('eases', () => {
  it.each([
    ['easeOut', easeOut],
    ['easeIn', easeIn],
    ['easeInOut', easeInOut],
  ])('%s runs from 0 to 1 without overshoot', (_name, ease) => {
    expect(ease(0)).toBe(0)
    expect(ease(1)).toBe(1)
    let last = 0
    for (let t = 0.05; t <= 1; t += 0.05) {
      const value = ease(t)
      expect(value).toBeGreaterThanOrEqual(last)
      expect(value).toBeLessThanOrEqual(1)
      last = value
    }
  })
})

describe('Tweens', () => {
  it('moves a value to its target over the duration', () => {
    const tweens = new Tweens()
    const target = { value: 0 }
    tweens.to(target, 10, { duration: 1, ease: linear })
    tweens.update(0.25)
    expect(target.value).toBeCloseTo(2.5)
    tweens.update(0.5)
    expect(target.value).toBeCloseTo(7.5)
    tweens.update(10)
    expect(target.value).toBe(10)
  })

  it('jumps straight to the end with no duration', () => {
    const tweens = new Tweens()
    const target = { value: 3 }
    tweens.to(target, -1)
    expect(target.value).toBe(3)
    tweens.update(0)
    expect(target.value).toBe(-1)
  })

  it('waits out the delay, and starts from the value at that moment', () => {
    const tweens = new Tweens()
    const target = { value: 0 }
    tweens.to(target, 10, { duration: 1, delay: 0.5, ease: linear })
    tweens.update(0.4)
    expect(target.value).toBe(0)
    target.value = 5
    tweens.update(0.1)
    expect(target.value).toBe(5)
    tweens.update(0.5)
    expect(target.value).toBeCloseTo(7.5)
  })

  it('replaces a running tween on the same target, from where it got to', () => {
    const tweens = new Tweens()
    const target = { value: 0 }
    const replaced = vi.fn()
    tweens.to(target, 10, { duration: 1, ease: linear, onComplete: replaced })
    tweens.update(0.5)
    tweens.to(target, 0, { duration: 1, ease: linear })
    tweens.update(0.5)
    expect(target.value).toBeCloseTo(2.5)
    tweens.update(0.5)
    expect(target.value).toBe(0)
    expect(replaced).not.toHaveBeenCalled()
  })

  it('runs onComplete once, after the end value is written, and lets it start a new tween', () => {
    const tweens = new Tweens()
    const target = { value: 0 }
    const done = vi.fn(() => {
      expect(target.value).toBe(1)
      tweens.to(target, 2, { duration: 1, ease: linear })
    })
    tweens.to(target, 1, { duration: 0.5, onComplete: done })
    tweens.update(0.5)
    expect(done).toHaveBeenCalledOnce()
    tweens.update(0.5)
    expect(target.value).toBeCloseTo(1.5)
    tweens.update(0.5)
    expect(target.value).toBe(2)
    expect(done).toHaveBeenCalledOnce()
  })

  it('kill stops a tween where it is, and leaves the others running', () => {
    const tweens = new Tweens()
    const a = { value: 0 }
    const b = { value: 0 }
    tweens.to(a, 10, { duration: 1, ease: linear })
    tweens.to(b, 10, { duration: 1, ease: linear })
    tweens.update(0.5)
    tweens.kill(a)
    tweens.update(0.5)
    expect(a.value).toBeCloseTo(5)
    expect(b.value).toBe(10)
  })

  it('clear stops every tween', () => {
    const tweens = new Tweens()
    const target = { value: 0 }
    const done = vi.fn()
    tweens.to(target, 1, { duration: 1, onComplete: done })
    tweens.clear()
    tweens.update(5)
    expect(target.value).toBe(0)
    expect(done).not.toHaveBeenCalled()
  })

  it('keeps many tweens in step when some finish early', () => {
    const tweens = new Tweens()
    const targets = Array.from({ length: 50 }, () => ({ value: 0 }))
    targets.forEach((target, i) => tweens.to(target, 1, { duration: (i % 5) + 1, ease: linear }))
    tweens.update(2.5)
    targets.forEach((target, i) => expect(target.value).toBeCloseTo(Math.min(1, 2.5 / ((i % 5) + 1))))
    tweens.update(10)
    for (const target of targets) expect(target.value).toBe(1)
  })
})
