import { describe, expect, it, vi } from 'vitest'
import { EVERY_CHANGE } from '../../src/config/changes'
import type { GlobeConfig } from '../../src/config/GlobeConfig'
import { DotLayer } from '../../src/layers/DotLayer'
import { createTestContext } from '../support/createTestContext'

function createLayer(options: Partial<GlobeConfig> = {}) {
  const ctx = createTestContext(options)
  const layer = new DotLayer(ctx)
  layer.apply(EVERY_CHANGE)
  return { ctx, layer, mesh: layer.mesh }
}

/** What a change did to the dot field: kept it, reshaped it (same dots) or rebuilt it (new dots). */
function effectOf(patch: Partial<GlobeConfig>, options: Partial<GlobeConfig> = {}) {
  const { ctx, layer, mesh } = createLayer(options)
  const before = mesh.geometry
  const phases = before.getAttribute('a_phase')
  const disposed = vi.fn()
  before.addEventListener('dispose', disposed)
  const programVersion = mesh.material.version
  const changes = ctx.change(patch)
  expect(changes.size, 'the patch should change something').toBeGreaterThan(0)
  layer.apply(changes)
  const after = mesh.geometry
  const kind = after === before ? 'kept' : after.getAttribute('a_phase') === phases ? 'reshaped' : 'rebuilt'
  return { kind, ctx, mesh, disposed: disposed.mock.calls.length > 0, recompiled: mesh.material.version !== programVersion }
}

describe('DotLayer', () => {
  it('builds the field once on creation, as one mesh', () => {
    const { ctx, mesh } = createLayer()
    expect(ctx.group.children).toEqual([mesh])
    expect(mesh.geometry.instanceCount).toBeGreaterThan(1000)
  })

  it.each<[string, Partial<GlobeConfig>]>([
    ['dotColor', { dotColor: '#ffffff' }],
    ['dotHighlight', { dotHighlight: '#000000' }],
    ['twinkleAmount', { twinkleAmount: 0.3 }],
    ['twinkleSpeed', { twinkleSpeed: 3 }],
    ['twinkleLift', { twinkleLift: 1 }],
    ['twinkleGrow', { twinkleGrow: 1 }],
    ['dotLift', { dotLift: 1 }],
    ['dotScatter', { dotScatter: 1 }],
    ['dotOpacity', { dotOpacity: 0.95 }],
    ['oceanColor', { oceanColor: '#ff0000' }],
    ['spotColor', { spotColor: '#00ff00' }],
    ['zoom', { zoom: 2 }],
  ])('keeps the field for a %s change', (_key, patch) => {
    const { kind, disposed } = effectOf(patch)
    expect(kind).toBe('kept')
    expect(disposed).toBe(false)
  })

  it.each<[string, Partial<GlobeConfig>]>([
    ['dotSides', { dotSides: 6 }],
    ['dotRotation', { dotRotation: 45 }],
    ['dotSize', { dotSize: 0.2 }],
  ])('reshapes in place for a %s change, and frees the old outline', (_key, patch) => {
    const { kind, disposed, mesh } = effectOf(patch)
    expect(kind).toBe('reshaped')
    expect(disposed).toBe(true)
    expect(mesh.geometry.instanceCount).toBeGreaterThan(1000)
  })

  it.each<[string, Partial<GlobeConfig>]>([
    ['dotsOn', { dotsOn: 'everywhere' }],
    ['dotDensity', { dotDensity: 1.5 }],
    ['seed', { seed: 2 }],
  ])('rebuilds for a %s change, and frees the old field', (_key, patch) => {
    const { kind, disposed } = effectOf(patch)
    expect(kind).toBe('rebuilt')
    expect(disposed).toBe(true)
  })

  it('rebuilds once with the new shape when placement and shape change together', () => {
    const { kind, mesh } = effectOf({ dotDensity: 0.5, dotSides: 7 })
    expect(kind).toBe('rebuilt')
    expect(mesh.geometry.getAttribute('position').count).toBe(7)
  })

  it('writes colours and amounts straight into the uniforms', () => {
    const { ctx, layer, mesh } = createLayer()
    const { uniforms } = mesh.material
    const color = uniforms.u_color.value
    layer.apply(ctx.change({ dotColor: '#ff0000', dotHighlight: '#0000ff', twinkleAmount: 0.25, twinkleGrow: 1.5, dotOpacity: 0.5 }))
    // The same Color object, edited in place: no allocation for a colour slider.
    expect(uniforms.u_color.value).toBe(color)
    expect([color.r, color.g, color.b]).toEqual([1, 0, 0])
    expect(uniforms.u_highlight.value.b).toBe(1)
    expect(uniforms.u_twinkle.value).toBe(0.25)
    expect(uniforms.u_twinkleGrow.value).toBe(1.5)
    expect(uniforms.u_opacity.value).toBe(0.5)
  })

  it('tells the spots how high the dots reach', () => {
    const { ctx, layer, mesh } = createLayer()
    layer.apply(ctx.change({ dotLift: 1, dotScatter: 0.5, twinkleLift: 0.25 }))
    expect(mesh.material.uniforms.u_lift.value).toBe(1)
    expect(mesh.material.uniforms.u_scatter.value).toBe(0.5)
    expect(mesh.material.uniforms.u_twinkleLift.value).toBe(0.25)
    expect(ctx.shared.u_dotTop.value).toBe(1.75)
  })

  it('recompiles the shader only when dot opacity crosses 1, not on every slider step', () => {
    expect(effectOf({ dotOpacity: 0.9 }).recompiled).toBe(true)
    expect(effectOf({ dotOpacity: 0.8 }, { dotOpacity: 0.9 }).recompiled).toBe(false)
    expect(effectOf({ dotOpacity: 1 }, { dotOpacity: 0.9 }).recompiled).toBe(true)
  })

  it('advances the twinkle clock by twinkleSpeed and wraps it at pi', () => {
    const { ctx, layer } = createLayer({ twinkleSpeed: 2 })
    layer.update(0.5)
    expect(ctx.shared.u_time.value).toBeCloseTo(1)
    for (let i = 0; i < 1000; i++) layer.update(1 / 60)
    expect(ctx.shared.u_time.value).toBeGreaterThanOrEqual(0)
    expect(ctx.shared.u_time.value).toBeLessThan(Math.PI)
  })

  it('draws the same globe for the same seed, and another for another seed', () => {
    const phases = (seed: number) => Array.from(createLayer({ seed }).mesh.geometry.getAttribute('a_phase').array)
    expect(phases(7)).toEqual(phases(7))
    expect(phases(7)).not.toEqual(phases(8))
  })

  it('frees its geometry and material and leaves the scene on dispose', () => {
    const { ctx, layer, mesh } = createLayer()
    const geometry = vi.fn()
    const material = vi.fn()
    mesh.geometry.addEventListener('dispose', geometry)
    mesh.material.addEventListener('dispose', material)
    layer.dispose()
    expect(geometry).toHaveBeenCalledOnce()
    expect(material).toHaveBeenCalledOnce()
    expect(ctx.group.children).toHaveLength(0)
  })
})
