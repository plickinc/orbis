import { describe, expect, it } from 'vitest'
import { EVERY_CHANGE } from '../../src/config/changes'
import type { GlobeConfig } from '../../src/config/GlobeConfig'
import { dotKey, snapToDot } from '../../src/geo/coordinates'
import { DotLayer } from '../../src/layers/DotLayer'
import { SpotLayer } from '../../src/layers/SpotLayer'
import { createTestContext } from '../support/createTestContext'
import { PLACES } from '../support/places'

/** Dots, then spots, sharing one seeded source, in the order createGlobe builds them. */
function createLayers(options: Partial<GlobeConfig> = {}, places = PLACES) {
  const ctx = createTestContext({ litSpots: 6, ...options }, places)
  const dots = new DotLayer(ctx)
  const spots = new SpotLayer(ctx)
  dots.apply(EVERY_CHANGE)
  spots.apply(EVERY_CHANGE)
  return { ctx, dots, spots }
}

const litIds = (spots: SpotLayer<unknown>) => spots.spots.map((spot) => spot.place.id)

/** Runs `seconds` of frames the way createGlobe does: tweens first, then layers. */
function run(layers: ReturnType<typeof createLayers>, seconds: number, dt = 1 / 60) {
  for (let t = 0; t < seconds; t += dt) {
    layers.ctx.tweens.update(dt)
    layers.dots.update(dt)
    layers.spots.update(dt)
  }
}

describe('SpotLayer', () => {
  it('lights litSpots places, each on its own dot', () => {
    const { spots } = createLayers()
    expect(spots.spots).toHaveLength(6)
    expect(new Set(litIds(spots)).size).toBe(6)
    expect(new Set(spots.spots.map((spot) => dotKey(spot.dot))).size).toBe(6)
    for (const spot of spots.spots) expect(spot.dot).toEqual(snapToDot(spot.place.lat, spot.place.lon, 1))
  })

  it('never lights two places that share a dot', () => {
    // Each place, plus a neighbour standing on the very dot it snaps to.
    const crowded = PLACES.slice(0, 5).flatMap((place) => {
      const [lat, lon] = snapToDot(place.lat, place.lon, 1)
      return [place, { id: `${place.id}-next-door`, lat, lon }]
    })
    const layers = createLayers({ litSpots: 10, swapEvery: 0.5 }, crowded)
    expect(layers.spots.spots).toHaveLength(5)
    for (let second = 0; second < 20; second++) {
      run(layers, 1)
      const dots = layers.spots.spots.map((spot) => dotKey(spot.dot))
      expect(new Set(dots).size).toBe(dots.length)
    }
  })

  it('lights no more spots than there are places', () => {
    expect(createLayers({ litSpots: 30 }, PLACES.slice(0, 4)).spots.spots).toHaveLength(4)
    expect(createLayers({ litSpots: 0 }).spots.spots).toHaveLength(0)
  })

  it('lights the same places for the same seed', () => {
    expect(litIds(createLayers({ seed: 11 }).spots)).toEqual(litIds(createLayers({ seed: 11 }).spots))
    const seeds = [1, 2, 3, 4, 5].map((seed) => litIds(createLayers({ seed }).spots).join())
    expect(new Set(seeds).size).toBeGreaterThan(1)
  })

  it('hands off the same way for the same seed', () => {
    const a = createLayers({ seed: 5 })
    const b = createLayers({ seed: 5 })
    run(a, 30)
    run(b, 30)
    expect(litIds(a.spots)).toEqual(litIds(b.spots))
  })

  it('keeps every lit place and dot unique while handing off', () => {
    const layers = createLayers({ swapEvery: 0.5 })
    for (let second = 0; second < 40; second++) {
      run(layers, 1)
      const ids = litIds(layers.spots)
      expect(new Set(ids).size).toBe(ids.length)
      expect(new Set(layers.spots.spots.map((spot) => dotKey(spot.dot))).size).toBe(ids.length)
    }
  })

  it('recolours the lit spots in place', () => {
    const { ctx, spots } = createLayers()
    const meshes = spots.spots.map((spot) => spot.mesh)
    const geometries = meshes.map((mesh) => mesh.geometry)
    spots.apply(ctx.change({ spotColor: '#00ff00' }))
    expect(spots.spots.map((spot) => spot.mesh)).toEqual(meshes)
    expect(spots.spots.map((spot) => spot.mesh.geometry)).toEqual(geometries)
    for (const mesh of meshes) expect(mesh.material.uniforms.u_color.value.g).toBe(1)
  })

  it('reshapes the lit spots in place when the dot shape or spot size changes', () => {
    const { ctx, spots } = createLayers()
    const meshes = spots.spots.map((spot) => spot.mesh)
    const geometries = meshes.map((mesh) => mesh.geometry)
    spots.apply(ctx.change({ dotSides: 4, spotSize: 0.3 }))
    expect(spots.spots.map((spot) => spot.mesh)).toEqual(meshes)
    spots.spots.forEach((spot, i) => {
      expect(spot.mesh.geometry).not.toBe(geometries[i])
      expect(spot.mesh.geometry.getAttribute('position').count).toBe(4)
    })
  })

  it.each<[string, Partial<GlobeConfig>]>([
    ['litSpots', { litSpots: 5 }],
    ['dotDensity', { dotDensity: 2 }],
    ['seed', { seed: 99 }],
  ])('relights every spot for a %s change', (_key, patch) => {
    const { ctx, spots } = createLayers()
    const meshes = new Set(spots.spots.map((spot) => spot.mesh))
    spots.apply(ctx.change(patch))
    for (const spot of spots.spots) expect(meshes.has(spot.mesh)).toBe(false)
  })

  it('removes every spot from the scene on dispose', () => {
    const { ctx, dots, spots } = createLayers()
    spots.dispose()
    expect(ctx.group.children).toEqual([dots.mesh])
  })
})
