import { MathUtils, Vector3, type Camera, type Group } from 'three'
import type { GlobeConfig } from '../config/GlobeConfig'
import { latLonToVector } from '../geo/coordinates'
import type { GlobeSpot } from '../types'

/** The most the globe leans toward a far-north or far-south target, in radians. */
const MAX_LEAN = 0.3
/** How much of the target's latitude the lean follows. */
const LEAN_SHARE = 0.6

const target = new Vector3()
const point = new Vector3()

/**
 * Turns the globe so `centerOn` (or else the middle of the places) faces the
 * camera, leaning toward its latitude a little, plus `tilt` degrees.
 */
export function orient(globe: Group, camera: Camera, config: GlobeConfig, places: readonly GlobeSpot<unknown>[]): void {
  const tilt = MathUtils.degToRad(config.tilt)
  if (config.centerOn) {
    latLonToVector(config.centerOn.lat, config.centerOn.lon, 1, target)
  } else {
    target.set(0, 0, 0)
    for (const place of places) target.add(latLonToVector(place.lat, place.lon, 1, point))
  }
  // No places, or places that cancel out: nothing to face.
  if (target.lengthSq() === 0) {
    globe.rotation.set(tilt, 0, 0)
    return
  }
  target.normalize()
  globe.rotation.y = Math.atan2(camera.position.x, camera.position.z) - Math.atan2(target.x, target.z)
  globe.rotation.x = tilt + MathUtils.clamp(Math.asin(target.y) * LEAN_SHARE, -MAX_LEAN, MAX_LEAN)
}
