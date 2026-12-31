import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { DOT_RADIUS, dotKey, dotsInRing, latLonToVector, OCEAN_RADIUS, ringLatitudes, snapToDot } from '../../src/geo/coordinates'
import { createRandom } from '../../src/util/createRandom'

const DEG = Math.PI / 180

/** The inverse of latLonToVector, longitude in -180 to 180. */
function vectorToLatLon(v: Vector3): [lat: number, lon: number] {
  const r = v.length()
  const lat = 90 - Math.acos(v.y / r) / DEG
  let lon = Math.atan2(v.z, -v.x) / DEG - 180
  if (lon < -180) lon += 360
  return [lat, lon]
}

describe('latLonToVector', () => {
  it('puts the poles and the prime meridian where expected', () => {
    const north = latLonToVector(90, 0, 10)
    expect(north.x).toBeCloseTo(0)
    expect(north.y).toBeCloseTo(10)
    expect(north.z).toBeCloseTo(0)
    const greenwich = latLonToVector(0, 0, 10)
    expect(greenwich.x).toBeCloseTo(10)
    expect(greenwich.y).toBeCloseTo(0)
    expect(greenwich.z).toBeCloseTo(0)
    expect(latLonToVector(-90, 0, 10).y).toBeCloseTo(-10)
  })

  it('lands on the sphere of the given radius', () => {
    const random = createRandom(3)
    for (let i = 0; i < 500; i++) {
      const v = latLonToVector(random() * 180 - 90, random() * 360 - 180, OCEAN_RADIUS)
      expect(v.length()).toBeCloseTo(OCEAN_RADIUS, 9)
    }
  })

  it('round-trips through its inverse', () => {
    const random = createRandom(4)
    for (let i = 0; i < 500; i++) {
      const lat = random() * 178 - 89
      const lon = random() * 359.8 - 179.9
      const [backLat, backLon] = vectorToLatLon(latLonToVector(lat, lon, DOT_RADIUS))
      expect(backLat).toBeCloseTo(lat, 9)
      expect(backLon).toBeCloseTo(lon, 9)
    }
  })

  it('writes into the vector it is given', () => {
    const out = new Vector3()
    expect(latLonToVector(10, 20, 1, out)).toBe(out)
  })
})

describe('rings', () => {
  it.each([0.25, 0.5, 1, 1.1, 2, 2.5, 5])('at density %s start at the north pole, 1 / density degrees apart', (density) => {
    const rings = ringLatitudes(density)
    expect(rings[0]).toBe(90)
    expect(rings.length).toBe(Math.ceil(180 * density - 1e-6))
    for (let i = 1; i < rings.length; i++) expect(rings[i - 1] - rings[i]).toBeCloseTo(1 / density, 3)
    expect(rings[rings.length - 1]).toBeGreaterThan(-90)
  })

  it('adds no ring for float noise (180 * 1.1 is not quite 198)', () => {
    expect(ringLatitudes(1.1)).toHaveLength(198)
  })

  it('fits fewer dots toward the poles, and always at least one', () => {
    expect(dotsInRing(0, 1)).toBe(360)
    expect(dotsInRing(60, 1)).toBe(180)
    // Rounded down, so a ring never packs its dots closer than the spacing (cos 45 * 360 is 254.6).
    expect(dotsInRing(45, 1)).toBe(254)
    expect(dotsInRing(90, 1)).toBe(1)
    expect(dotsInRing(0, 2.5)).toBe(900)
    expect(dotsInRing(-45, 1)).toBe(dotsInRing(45, 1))
  })
})

describe('snapToDot', () => {
  it.each([0.5, 1, 1.1, 2.5])('lands exactly on a dot of the field at density %s', (density) => {
    const rings = new Set(ringLatitudes(density))
    const random = createRandom(5)
    for (let i = 0; i < 300; i++) {
      const [lat, lon] = snapToDot(random() * 180 - 90, random() * 360 - 180, density)
      expect(rings.has(lat)).toBe(true)
      const count = dotsInRing(lat, density)
      const slot = ((lon + 180) / 360) * count
      expect(slot).toBeCloseTo(Math.round(slot), 9)
      expect(lon).toBeGreaterThanOrEqual(-180)
      expect(lon).toBeLessThan(180)
    }
  })

  it('is stable: snapping a snapped dot changes nothing', () => {
    const random = createRandom(6)
    for (let i = 0; i < 300; i++) {
      const once = snapToDot(random() * 180 - 90, random() * 360 - 180, 1.3)
      expect(snapToDot(once[0], once[1], 1.3)).toEqual(once)
    }
  })

  it('picks the nearest dot: within half a step in each direction', () => {
    const random = createRandom(8)
    for (let i = 0; i < 300; i++) {
      const lat = random() * 170 - 85
      const lon = random() * 360 - 180
      const [dotLat, dotLon] = snapToDot(lat, lon, 1.5)
      expect(Math.abs(dotLat - lat)).toBeLessThanOrEqual(0.5 / 1.5 + 1e-9)
      const step = 360 / dotsInRing(dotLat, 1.5)
      const gap = Math.abs(((dotLon - lon + 540) % 360) - 180)
      expect(gap).toBeLessThanOrEqual(step / 2 + 1e-9)
    }
    expect(snapToDot(0.4, 0.4, 1)).toEqual([0, 0])
  })

  it('treats 180 and -180 as the same dot', () => {
    expect(dotKey(snapToDot(10, 180, 1))).toBe(dotKey(snapToDot(10, -180, 1)))
  })

  it('clamps to the last ring past the south pole', () => {
    const rings = ringLatitudes(1)
    expect(snapToDot(-95, 0, 1)[0]).toBe(rings[rings.length - 1])
  })
})
