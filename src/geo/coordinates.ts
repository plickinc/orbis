import { Vector3 } from 'three'

/** Radius of the ocean sphere. Everything else is sized against it. */
export const OCEAN_RADIUS = 24
/** Radius the dots sit on, just above the ocean. */
export const DOT_RADIUS = 24.5

const DEG = Math.PI / 180

/** Latitude and longitude, in degrees, to a point on a sphere of radius `r`. */
export function latLonToVector(lat: number, lon: number, r: number, out = new Vector3()): Vector3 {
  const phi = (90 - lat) * DEG
  const theta = (lon + 180) * DEG
  return out.set(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta))
}

/** Rings of latitude, `1 / density` degrees apart, north to south. */
export function ringLatitudes(density: number): number[] {
  const step = 1 / density
  const rings: number[] = []
  for (let lat = 90; lat > -90; lat -= step) rings.push(+lat.toFixed(4))
  return rings
}

/** How many dots fit round the ring at `lat`: fewer toward the poles, so spacing stays even. */
export function dotsInRing(lat: number, density: number): number {
  return Math.max(1, Math.floor(Math.cos(Math.abs(lat) * DEG) * 360 * density))
}

/** The dot nearest a real place: as precise as the globe can draw it. */
export function snapToDot(lat: number, lon: number, density: number): [lat: number, lon: number] {
  const step = 1 / density
  const ringLat = Math.min(90, Math.max(-90 + step, Math.round(lat / step) * step))
  const lonStep = 360 / dotsInRing(ringLat, density)
  return [+ringLat.toFixed(4), -180 + Math.round((lon + 180) / lonStep) * lonStep]
}

/** A stable key for a snapped dot, so two places never light the same one. */
export function dotKey([lat, lon]: [number, number]): string {
  return `${lat}:${lon.toFixed(3)}`
}
