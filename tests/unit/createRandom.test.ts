import { describe, expect, it } from 'vitest'
import { createRandom } from '../../src/util/createRandom'

const draw = (seed: number, count: number) => {
  const random = createRandom(seed)
  return Array.from({ length: count }, () => random())
}

describe('createRandom', () => {
  it('draws the same numbers for the same seed', () => {
    expect(draw(7, 1000)).toEqual(draw(7, 1000))
  })

  it('draws different numbers for different seeds', () => {
    expect(draw(7, 10)).not.toEqual(draw(8, 10))
    expect(draw(0, 10)).not.toEqual(draw(1, 10))
  })

  it('stays in [0, 1) and spreads evenly', () => {
    const values = draw(42, 20000)
    const buckets = new Array<number>(10).fill(0)
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
      buckets[Math.floor(value * 10)]++
    }
    for (const bucket of buckets) expect(Math.abs(bucket - 2000)).toBeLessThan(200)
    const mean = values.reduce((sum, v) => sum + v, 0) / values.length
    expect(mean).toBeCloseTo(0.5, 1)
  })

  it('keeps a fixed sequence, so a seed draws the same globe across versions', () => {
    expect(draw(1, 3).map((v) => v.toFixed(8))).toMatchInlineSnapshot(`
      [
        "0.62707394",
        "0.00273572",
        "0.52744704",
      ]
    `)
  })

  it('falls back to Math.random without a seed', () => {
    expect(createRandom()).toBe(Math.random)
  })
})
