import { Color } from 'three'
import { describe, expect, it } from 'vitest'
import { exactColor } from '../../src/util/exactColor'

describe('exactColor', () => {
  it('keeps hex channels exactly as written, with no linear conversion', () => {
    const color = exactColor('#ff533d')
    expect(color.r).toBe(1)
    expect(color.g).toBeCloseTo(0x53 / 255, 10)
    expect(color.b).toBeCloseTo(0x3d / 255, 10)
  })

  it('reads rgb() and named colours the same way', () => {
    const rgb = exactColor('rgb(128, 64, 32)')
    expect(rgb.r).toBeCloseTo(128 / 255, 10)
    expect(rgb.g).toBeCloseTo(64 / 255, 10)
    expect(rgb.b).toBeCloseTo(32 / 255, 10)
    const named = exactColor('white')
    expect([named.r, named.g, named.b]).toEqual([1, 1, 1])
  })

  it('writes into the colour it is given', () => {
    const target = new Color()
    expect(exactColor('#123456', target)).toBe(target)
    expect(target.b).toBeCloseTo(0x56 / 255, 10)
  })
})
