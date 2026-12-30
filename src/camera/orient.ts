import { Vector3, type Camera, type Group } from 'three'
import type { GlobeConfig } from '../config/GlobeConfig'
import { latLonToVector } from '../geo/coordinates'
import type { GlobeSpot } from '../types'

/**
 * Turns the globe so `centerOn` (or else the middle of the places) faces the
 * camera, leaning toward its latitude a little, plus `tilt`.
 */
export function orient(globe: Group, camera: Camera, config: GlobeConfig, places: GlobeSpot<unknown>[]): void {
  const tilt = (config.tilt * Math.PI) / 180
  const target = config.centerOn
    ? latLonToVector(config.centerOn.lat, config.centerOn.lon, 1)
    : places.reduce((sum, p) => sum.add(latLonToVector(p.lat, p.lon, 1)), new Vector3())
  if (target.lengthSq() === 0) {
    globe.rotation.set(tilt, 0, 0)
    return
  }
  target.normalize()
  globe.rotation.y = Math.atan2(camera.position.x, camera.position.z) - Math.atan2(target.x, target.z)
  globe.rotation.x = tilt + Math.min(0.5, Math.max(-0.5, Math.asin(target.y))) * 0.6
}
