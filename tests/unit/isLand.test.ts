import { describe, expect, it } from 'vitest'
import { isLand } from '../../src/geo/isLand'
import { LAND_MASK_BASE64, LAND_MASK_HEIGHT, LAND_MASK_WIDTH } from '../../src/geo/landMask'

describe('land mask', () => {
  it('is a 360 by 180 grid of one bit per degree', () => {
    expect(LAND_MASK_WIDTH).toBe(360)
    expect(LAND_MASK_HEIGHT).toBe(180)
    expect(atob(LAND_MASK_BASE64).length).toBe((LAND_MASK_WIDTH * LAND_MASK_HEIGHT) / 8)
  })

  it('is read the way its header says: row 0 at 90N, column 0 at 180W, bits little-endian', () => {
    const bytes = atob(LAND_MASK_BASE64)
    for (let row = 0; row < LAND_MASK_HEIGHT; row++) {
      for (let col = 0; col < LAND_MASK_WIDTH; col++) {
        const bit = row * LAND_MASK_WIDTH + col
        const land = (bytes.charCodeAt(bit >> 3) & (1 << (bit & 7))) !== 0
        // The centre of the cell, then its two inner corners: all in the same cell.
        const lat = 89.5 - row
        const lon = -179.5 + col
        if (isLand(lat, lon) !== land || isLand(lat + 0.49, lon - 0.49) !== land || isLand(lat - 0.49, lon + 0.49) !== land) {
          expect.fail(`cell at row ${row}, column ${col} (${lat}, ${lon}) disagrees with the mask`)
        }
      }
    }
  })
})

describe('isLand', () => {
  it.each([
    ['the Sahara', 23, 13],
    ['the Amazon', -3, -60],
    ['Siberia', 62, 100],
    ['central Australia', -25, 134],
    ['the US Great Plains', 39, -98],
    ['Antarctica', -80, 0],
    ['the South Pole', -90, 0],
  ])('is land in %s', (_name, lat, lon) => {
    expect(isLand(lat, lon)).toBe(true)
  })

  it.each([
    ['the mid-Pacific', 0, -150],
    ['the mid-Atlantic', 30, -40],
    ['the Indian Ocean', -20, 80],
    ['the Southern Ocean', -55, -120],
    ['the North Pole', 90, 0],
  ])('is sea in %s', (_name, lat, lon) => {
    expect(isLand(lat, lon)).toBe(false)
  })

  it('wraps longitude all the way round', () => {
    for (const [lat, lon] of [[23, 13], [0, -150], [-3, -60], [35, 139]]) {
      expect(isLand(lat, lon + 360)).toBe(isLand(lat, lon))
      expect(isLand(lat, lon - 360)).toBe(isLand(lat, lon))
      expect(isLand(lat, lon + 720)).toBe(isLand(lat, lon))
    }
    expect(isLand(10, 180)).toBe(isLand(10, -180))
  })

  it('clamps latitude past the poles', () => {
    expect(isLand(95, 0)).toBe(isLand(90, 0))
    expect(isLand(-120, 50)).toBe(isLand(-90, 50))
  })

  it('covers about 29% of the surface, weighted by area', () => {
    let land = 0
    let total = 0
    for (let lat = -89.5; lat < 90; lat++) {
      const weight = Math.cos((lat * Math.PI) / 180)
      for (let lon = -179.5; lon < 180; lon++) {
        total += weight
        if (isLand(lat, lon)) land += weight
      }
    }
    expect(land / total).toBeGreaterThan(0.26)
    expect(land / total).toBeLessThan(0.33)
  })
})
