import { describe, expect, it } from 'vitest'
import { EVERY_CHANGE } from '../../src/config/changes'
import type { GlobeConfig } from '../../src/config/GlobeConfig'
import { OceanLayer } from '../../src/layers/OceanLayer'
import { createTestContext } from '../support/createTestContext'

function createLayer(options: Partial<GlobeConfig> = {}) {
  const ctx = createTestContext(options)
  const layer = new OceanLayer(ctx)
  layer.apply(EVERY_CHANGE)
  return { ctx, layer, mesh: layer.mesh }
}

describe('OceanLayer', () => {
  it('changes colour, shading and visibility without a new sphere', () => {
    const { ctx, layer, mesh } = createLayer()
    const geometry = mesh.geometry
    const color = mesh.material.uniforms.u_color.value
    layer.apply(ctx.change({ oceanColor: '#00ff00', oceanShading: 0.8, showOcean: false }))
    expect(mesh.geometry).toBe(geometry)
    expect(mesh.material.uniforms.u_color.value).toBe(color)
    expect([color.r, color.g, color.b]).toEqual([0, 1, 0])
    expect(mesh.material.uniforms.u_shading.value).toBe(0.8)
    expect(mesh.visible).toBe(false)
  })

  it('shows exactly the chosen colour at full opacity', () => {
    const { mesh } = createLayer({ oceanColor: '#040806', oceanOpacity: 1 })
    const color = mesh.material.uniforms.u_color.value
    expect(color.r).toBeCloseTo(4 / 255, 10)
    expect(color.g).toBeCloseTo(8 / 255, 10)
    expect(color.b).toBeCloseTo(6 / 255, 10)
    expect(mesh.material.uniforms.u_opacity.value).toBe(1)
    expect(mesh.material.transparent).toBe(false)
  })

  it('recompiles only when opacity crosses 1', () => {
    const { ctx, layer, mesh } = createLayer({ oceanOpacity: 0.9 })
    let version = mesh.material.version
    layer.apply(ctx.change({ oceanOpacity: 0.5 }))
    expect(mesh.material.version).toBe(version)
    layer.apply(ctx.change({ oceanOpacity: 1 }))
    expect(mesh.material.version).not.toBe(version)
    expect(mesh.material.transparent).toBe(false)
    version = mesh.material.version
    layer.apply(ctx.change({ oceanOpacity: 0.2 }))
    expect(mesh.material.version).not.toBe(version)
    expect(mesh.material.transparent).toBe(true)
  })
})
