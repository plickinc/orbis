import { test } from 'vitest'
import { applyChanges, EVERY_CHANGE, resolveConfig } from '../../src/config/changes'
import { dotFieldGeometry, reshapeDotField, type DotShape } from '../../src/geometry/dots'
import { DotLayer } from '../../src/layers/DotLayer'
import { createRandom } from '../../src/util/createRandom'
import { Tweens } from '../../src/util/Tweens'
import { createTestContext } from '../support/createTestContext'

// Numbers only, no budgets: `npm run bench`. The budgets live in budgets.test.ts.
const SHAPE: DotShape = { sides: 5, rotation: 0, size: 0.12 }

test('dot field', async ({ bench }) => {
  const field = dotFieldGeometry('everywhere', SHAPE, 2.5, createRandom(1))
  let turn = 0
  await bench.compare(
    bench('build land, density 1', () => void dotFieldGeometry('land', SHAPE, 1, createRandom(1))),
    bench('build land, density 2.5', () => void dotFieldGeometry('land', SHAPE, 2.5, createRandom(1))),
    bench('build everywhere, density 2.5', () => void dotFieldGeometry('everywhere', SHAPE, 2.5, createRandom(1))),
    bench('reshape, density 2.5', () => void reshapeDotField(field, { ...SHAPE, sides: 3 + (turn++ % 30) })),
  )
})

test('a set() on the dot layer, by kind of change (no GPU)', async ({ bench }) => {
  const ctx = createTestContext()
  const layer = new DotLayer(ctx)
  layer.apply(EVERY_CHANGE)
  // Each change flips its setting from the value it has now, so every call really changes something.
  const { config } = ctx
  await bench.compare(
    bench('uniform write (dotColor)', () => layer.apply(ctx.change({ dotColor: config.dotColor === '#ffffff' ? '#000000' : '#ffffff' }))),
    bench('reshape (dotSides)', () => layer.apply(ctx.change({ dotSides: config.dotSides === 5 ? 6 : 5 }))),
    bench('rebuild (dotDensity)', () => layer.apply(ctx.change({ dotDensity: config.dotDensity === 1 ? 1.05 : 1 }))),
  )
})

test('settings', async ({ bench }) => {
  const options = { dotSides: 6, dotColor: '#fff', zoom: 1.4, centerOn: { lat: 30, lon: -97 }, seed: 7 }
  const config = resolveConfig({})
  let i = 0
  await bench.compare(
    bench('resolveConfig', () => void resolveConfig(options)),
    bench('applyChanges, 3 keys', () => {
      i++
      applyChanges(config, { dotSize: (i % 40) / 100, dotColor: i % 2 ? '#fff' : '#000', twinkleAmount: (i % 10) / 10 })
    }),
  )
})

test('per-frame work (no GPU)', async ({ bench }) => {
  const ctx = createTestContext()
  const layer = new DotLayer(ctx)
  layer.apply(EVERY_CHANGE)
  const tweens = new Tweens()
  const targets = Array.from({ length: 20 }, () => ({ value: 0 }))
  const restart = () => {
    for (const target of targets) tweens.to(target, target.value < 0.5 ? 1 : 0, { duration: 10 })
  }
  restart()
  let frames = 0
  await bench.compare(
    bench('DotLayer.update', () => layer.update(1 / 60)),
    bench('Tweens.update, 20 running', () => {
      // Restarted now and then, outside most samples, so the runner always has work.
      if (++frames % 500 === 0) restart()
      tweens.update(1 / 60)
    }),
  )
})
