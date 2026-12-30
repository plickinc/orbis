import { MathUtils, Vector3 } from 'three'

/** Radius of the ocean sphere, in globe units. Everything else is sized against it. */
export const OCEAN_RADIUS = 24
/** Radius the dots sit on, just above the ocean, in globe units. */
export const DOT_RADIUS = 24.5

const DEG = Math.PI / 180

/** Latitude and longitude, in degrees, to a point on a sphere of radius `r`, written into `out`. */
export function latLonToVector(lat: number, lon: number, r: number, out: Vector3 = new Vector3()): Vector3 {
  const phi = (90 - lat) * DEG
  const theta = (lon + 180) * DEG
  const ringRadius = r * Math.sin(phi)
  return out.set(-ringRadius * Math.cos(theta), r * Math.cos(phi), ringRadius * Math.sin(theta))
}

/** How many rings fit from the north pole down, the south pole itself left out. */
function ringCount(density: number): number {
  // The epsilon keeps float noise (180 * 1.1 = 198.00000000000003) from adding a ring.
  return Math.ceil(180 * density - 1e-6)
}

/**
 * Latitude of ring `index`, in degrees. Computed from the index, never by
 * repeated subtraction, so error does not build up toward the south. Rounded,
 * so the dot field and `snapToDot` agree on the exact value.
 */
function ringLatitude(index: number, density: number): number {
  return +(90 - index / density).toFixed(4)
}

/** Rings of latitude, in degrees, `1 / density` degrees apart, north to south. */
export function ringLatitudes(density: number): number[] {
  const count = ringCount(density)
  const rings = new Array<number>(count)
  for (let i = 0; i < count; i++) rings[i] = ringLatitude(i, density)
  return rings
}

/** How many dots fit round the ring at `lat` degrees: fewer toward the poles, so spacing stays even. */
export function dotsInRing(lat: number, density: number): number {
  return Math.max(1, Math.floor(Math.cos(Math.abs(lat) * DEG) * 360 * density))
}

/**
 * The dot nearest a real place, in degrees: as precise as the globe can draw
 * it. Uses the same formulas as the dot field, so a spot lands exactly on a dot.
 */
export function snapToDot(lat: number, lon: number, density: number): [lat: number, lon: number] {
  const ring = MathUtils.clamp(Math.round((90 - lat) * density), 0, ringCount(density) - 1)
  const ringLat = ringLatitude(ring, density)
  const count = dotsInRing(ringLat, density)
  // Wraps round the date line, so 180 and -180 are the same dot and get the same key.
  const slot = MathUtils.euclideanModulo(Math.round(((lon + 180) / 360) * count), count)
  return [ringLat, -180 + (slot * 360) / count]
}

/** A stable key for a snapped dot, so two places never light the same one. */
export function dotKey([lat, lon]: readonly [number, number]): string {
  return `${lat}:${lon.toFixed(3)}`
}
