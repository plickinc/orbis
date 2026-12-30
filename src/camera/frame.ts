import type { PerspectiveCamera, WebGLRenderer } from 'three'
import type { GlobeConfig } from '../config/GlobeConfig'
import { DOT_RADIUS } from '../geo/coordinates'

export const FOV = 30
/** Room left round the globe at zoom 1, as a share of the container. */
const MARGIN = 0.06

/** How far back the camera sits for the globe to just fit, divided by `zoom`. */
function fitDistance(aspect: number, zoom: number): number {
  const halfV = (FOV / 2) * (Math.PI / 180)
  const halfH = Math.atan(Math.tan(halfV) * aspect)
  return DOT_RADIUS / Math.sin(Math.min(halfV, halfH) * (1 - MARGIN)) / zoom
}

/** Sizes the drawing buffer to `width` x `height` and frames the globe by zoom and offset. */
export function frame(camera: PerspectiveCamera, renderer: WebGLRenderer, width: number, height: number, config: GlobeConfig): void {
  const h = Math.max(height, 1)
  camera.aspect = width / h
  // Keep the orbit angle; only the distance follows the size and zoom.
  camera.position.setLength(fitDistance(camera.aspect, config.zoom))
  // Slides the picture rather than the globe, so turning still pivots on its centre.
  camera.setViewOffset(width, h, -config.offsetX * width, -config.offsetY * h, width, h)
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, config.maxPixelRatio))
  renderer.setSize(width, h, false)
}
