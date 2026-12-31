import { afterAll, describe, expect, it } from 'vitest'
import { applyChanges, resolveConfig } from '../../src/config/changes'
import type { GlobeConfig } from '../../src/config/GlobeConfig'
import { dotFieldGeometry, reshapeDotField, type DotShape } from '../../src/geometry/dots'
import { createRandom } from '../../src/util/createRandom'
import { measure } from '../support/measure'

// Each budget is about 5x the median on an M-series laptop, so a slow CI
// runner passes but a real regression (several times slower) does not.
const SHAPE: DotShape = { sides: 5, rotation: 0, size: 0.12 }
const results: [task: string, median: number, budget: number][] = []

function within(task: string, budget: number, run: () => void): number {
  const { median } = measure(run)
  results.push([task, median, budget])
  expect(median, `${task}: median ${median.toFixed(3)} ms is over its ${budget} ms budget`).toBeLessThan(budget)
  return median
}

afterAll(() => {
  const rows = results.map(([task, median, budget]) => `  ${task.padEnd(36)}${median.toFixed(3).padStart(9)} ms   budget ${budget} ms`)
  console.log(['', 'orbis perf, median of 9 runs', ...rows, ''].join('\n'))
})

describe('dot field', () => {
  it('builds the land field at density 1', () => {
    within('build land, density 1', 12, () => void dotFieldGeometry('land', SHAPE, 1, createRandom(1)))
  })

  it('builds the land field at density 2.5', () => {
    within('build land, density 2.5', 60, () => void dotFieldGeometry('land', SHAPE, 2.5, createRandom(1)))
  })

  it('builds the whole sphere at density 2.5, and reshaping it costs a tiny share of that', () => {
    const rebuild = within('build everywhere, density 2.5', 100, () => void dotFieldGeometry('everywhere', SHAPE, 2.5, createRandom(1)))
    const field = dotFieldGeometry('everywhere', SHAPE, 2.5, createRandom(1))
    let turn = 0
    const thousand = within('reshape, density 2.5 (x1,000)', 8, () => {
      for (let i = 0; i < 1000; i++) reshapeDotField(field, { ...SHAPE, sides: 3 + (turn++ % 30) })
    })
    // A shape slider must never pay for placing the dots again.
    expect(thousand / 1000).toBeLessThan(rebuild / 100)
  })
})

describe('settings', () => {
  it('resolves options', () => {
    const options: Partial<GlobeConfig> = { dotSides: 6, dotColor: '#fff', zoom: 1.4, centerOn: { lat: 30, lon: -97 }, seed: 7 }
    within('resolveConfig (x10,000)', 30, () => {
      for (let i = 0; i < 10_000; i++) resolveConfig(options)
    })
  })

  it('applies changes', () => {
    const config = resolveConfig({})
    within('applyChanges, 3 keys (x10,000)', 15, () => {
      for (let i = 0; i < 10_000; i++) applyChanges(config, { dotSize: (i % 40) / 100, dotColor: i % 2 ? '#fff' : '#000', twinkleAmount: (i % 10) / 10 })
    })
  })
})
