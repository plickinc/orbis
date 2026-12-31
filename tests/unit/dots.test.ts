import { Vector3, type InstancedBufferAttribute } from 'three'
import { describe, expect, it } from 'vitest'
import type { DotPlacement } from '../../src/config/GlobeConfig'
import { DOT_RADIUS, dotsInRing, latLonToVector, ringLatitudes } from '../../src/geo/coordinates'
import { dotFieldGeometry, dotGeometry, reshapeDotField, type DotShape } from '../../src/geometry/dots'
import { createRandom } from '../../src/util/createRandom'

const SHAPE: DotShape = { sides: 5, rotation: 0, size: 0.12 }

const field = (placement: DotPlacement, density = 1, seed = 1, shape = SHAPE) =>
  dotFieldGeometry(placement, shape, density, createRandom(seed))

const gridSize = (density: number) => ringLatitudes(density).reduce((sum, lat) => sum + dotsInRing(lat, density), 0)
const attribute = (geometry: ReturnType<typeof field>, name: string) => geometry.getAttribute(name) as InstancedBufferAttribute

describe('dotFieldGeometry counts', () => {
  it.each([0.5, 1, 2.5])('at density %s, land plus sea is everywhere, and everywhere is the whole grid', (density) => {
    const land = field('land', density).instanceCount
    const ocean = field('ocean', density).instanceCount
    const everywhere = field('everywhere', density).instanceCount
    expect(land + ocean).toBe(everywhere)
    expect(everywhere).toBe(gridSize(density))
    expect(land / everywhere).toBeGreaterThan(0.25)
    expect(land / everywhere).toBeLessThan(0.35)
  })

  it('has no dots for "none"', () => {
    const none = field('none')
    expect(none.instanceCount).toBe(0)
    expect(attribute(none, 'a_center').count).toBe(0)
  })

  it('grows with the square of the density', () => {
    const ratio = field('land', 2.5).instanceCount / field('land', 1).instanceCount
    expect(ratio).toBeGreaterThan(2.5 ** 2 * 0.9)
    expect(ratio).toBeLessThan(2.5 ** 2 * 1.1)
  })

  it('sizes every per-dot attribute to the dot count exactly', () => {
    const geometry = field('land', 1.3)
    const count = geometry.instanceCount
    expect(attribute(geometry, 'a_center').count).toBe(count)
    expect(attribute(geometry, 'a_center').itemSize).toBe(3)
    expect(attribute(geometry, 'a_phase').count).toBe(count)
    expect(attribute(geometry, 'a_depth').count).toBe(count)
  })
})

describe('dotFieldGeometry contents', () => {
  it('puts every dot on the dot sphere', () => {
    const centers = attribute(field('everywhere', 0.5), 'a_center')
    const v = new Vector3()
    for (let i = 0; i < centers.count; i++) expect(v.fromBufferAttribute(centers, i).length()).toBeCloseTo(DOT_RADIUS, 4)
  })

  it('spreads phases over [0, 2pi) and press depths over [0.7, 1.3)', () => {
    const geometry = field('land')
    const phases = Array.from(attribute(geometry, 'a_phase').array)
    const depths = Array.from(attribute(geometry, 'a_depth').array)
    expect(Math.min(...phases)).toBeGreaterThanOrEqual(0)
    expect(Math.min(...phases)).toBeLessThan(0.01)
    expect(Math.max(...phases)).toBeLessThan(Math.PI * 2 + 1e-6)
    expect(Math.max(...phases)).toBeGreaterThan(Math.PI * 2 - 0.01)
    expect(Math.min(...depths)).toBeGreaterThanOrEqual(0.7 - 1e-6)
    expect(Math.min(...depths)).toBeLessThan(0.701)
    expect(Math.max(...depths)).toBeLessThan(1.3 + 1e-6)
    expect(Math.max(...depths)).toBeGreaterThan(1.299)
  })

  it('keeps the same dots and twinkle for a seed across versions', () => {
    const geometry = field('land', 1, 1)
    const first = (name: string) => Array.from(attribute(geometry, name).array.slice(0, 3), (v) => v.toFixed(5))
    expect({ count: geometry.instanceCount, center: first('a_center'), phase: first('a_phase'), depth: first('a_depth') }).toMatchInlineSnapshot(`
      {
        "center": [
          "0.54233",
          "24.31738",
          "2.93613",
        ],
        "count": 11705,
        "depth": [
          "0.70164",
          "1.28863",
          "0.86866",
        ],
        "phase": [
          "3.94002",
          "3.31405",
          "6.08450",
        ],
      }
    `)
  })

  it('draws the same field for the same seed', () => {
    const a = field('land', 1, 7)
    const b = field('land', 1, 7)
    expect(attribute(a, 'a_center').array).toEqual(attribute(b, 'a_center').array)
    expect(attribute(a, 'a_phase').array).toEqual(attribute(b, 'a_phase').array)
    expect(attribute(a, 'a_depth').array).toEqual(attribute(b, 'a_depth').array)
  })

  it('places the same dots but twinkles them differently for another seed', () => {
    const a = field('land', 1, 7)
    const b = field('land', 1, 8)
    expect(attribute(a, 'a_center').array).toEqual(attribute(b, 'a_center').array)
    expect(attribute(a, 'a_phase').array).not.toEqual(attribute(b, 'a_phase').array)
  })

  it('draws two random numbers per dot, so the spots that follow land the same way', () => {
    const random = createRandom(9)
    const count = dotFieldGeometry('land', SHAPE, 1, random).instanceCount
    const fresh = createRandom(9)
    for (let i = 0; i < count * 2; i++) fresh()
    expect(random()).toBe(fresh())
  })

  it('is bounded by a sphere round the whole field, not the one polygon', () => {
    const sphere = field('land').boundingSphere!
    expect(sphere.center.length()).toBe(0)
    expect(sphere.radius).toBeCloseTo(DOT_RADIUS + SHAPE.size)
  })
})

describe('dot shape', () => {
  it.each([3, 4, 5, 6, 32, 64])('a %s-sided dot is that many corners and a fan of sides - 2 triangles', (sides) => {
    const geometry = field('land', 0.5, 1, { ...SHAPE, sides })
    expect(geometry.getAttribute('position').count).toBe(sides)
    expect(geometry.getIndex()!.count).toBe((sides - 2) * 3)
  })

  it('fans out from the first corner, one triangle per pair of neighbours', () => {
    const index = field('none', 1, 1, { ...SHAPE, sides: 6 }).getIndex()!
    expect(Array.from(index.array)).toEqual([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5])
  })

  it('rounds the side count and never goes below a triangle', () => {
    expect(field('none', 1, 1, { ...SHAPE, sides: 5.6 }).getAttribute('position').count).toBe(6)
    expect(field('none', 1, 1, { ...SHAPE, sides: 1 }).getAttribute('position').count).toBe(3)
  })

  it('puts the corners at the dot size from the centre, turned by the rotation', () => {
    const position = field('none', 1, 1, { sides: 4, rotation: 45, size: 2 }).getAttribute('position')
    const corner = new Vector3()
    for (let i = 0; i < 4; i++) expect(corner.fromBufferAttribute(position, i).length()).toBeCloseTo(2)
    expect(position.getX(0)).toBeCloseTo(Math.SQRT2)
    expect(position.getY(0)).toBeCloseTo(Math.SQRT2)
  })

  it('dotGeometry lays one dot flat on the sphere at its centre', () => {
    const center = latLonToVector(30, 40, DOT_RADIUS)
    const geometry = dotGeometry(center, { sides: 6, rotation: 10, size: 0.5 })
    const position = geometry.getAttribute('position')
    const normal = center.clone().normalize()
    const corner = new Vector3()
    for (let i = 0; i < position.count; i++) {
      corner.fromBufferAttribute(position, i).sub(center)
      expect(corner.length()).toBeCloseTo(0.5)
      expect(corner.dot(normal)).toBeCloseTo(0)
    }
    expect(dotGeometry(latLonToVector(90, 0, DOT_RADIUS), SHAPE).getAttribute('position').count).toBe(5)
  })
})

describe('reshapeDotField', () => {
  it('keeps every dot and shares its data, with a new outline', () => {
    const before = field('land', 1.5)
    const after = reshapeDotField(before, { sides: 8, rotation: 30, size: 0.3 })
    expect(after).not.toBe(before)
    expect(after.instanceCount).toBe(before.instanceCount)
    for (const name of ['a_center', 'a_phase', 'a_depth']) expect(after.getAttribute(name)).toBe(before.getAttribute(name))
    expect(after.getAttribute('position').count).toBe(8)
    expect(after.getIndex()!.count).toBe(18)
    expect(after.boundingSphere!.radius).toBeCloseTo(DOT_RADIUS + 0.3)
  })

  it('draws no random numbers, so the twinkle stays put', () => {
    const before = field('land')
    const phases = attribute(before, 'a_phase').array.slice()
    const after = reshapeDotField(reshapeDotField(before, { ...SHAPE, sides: 3 }), SHAPE)
    expect(attribute(after, 'a_phase').array).toEqual(phases)
  })

  it('reshapes an empty field to an empty field', () => {
    expect(reshapeDotField(field('none'), SHAPE).instanceCount).toBe(0)
  })
})
