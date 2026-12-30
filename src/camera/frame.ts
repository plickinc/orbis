import { MathUtils, Vector2, type PerspectiveCamera, type WebGLRenderer } from 'three'
import type { GlobeConfig } from '../config/GlobeConfig'
import { DOT_RADIUS } from '../geo/coordinates'

/** Vertical field of view, in degrees. */
export const FOV = 30
/** Room left round the globe at zoom 1, as a share of the container. */
const MARGIN = 0.06
const HALF_FOV = MathUtils.degToRad(FOV / 2)
const TAN_HALF_FOV = Math.tan(HALF_FOV)

const size = new Vector2()

/** How far back the camera sits for the globe to just fit, in globe units. */
function fitDistance(aspect: number, zoom: number): number {
  const halfWidth = Math.atan(TAN_HALF_FOV * aspect)
  return DOT_RADIUS / Math.sin(Math.min(HALF_FOV, halfWidth) * (1 - MARGIN)) / zoom
}

/**
 * Sizes the drawing buffer to `width` x `height` CSS px and frames the globe
 * by zoom and offset. Cheap to call often: the buffer is only touched when
 * its size or pixel ratio really changed.
 */
export function frame(camera: PerspectiveCamera, renderer: WebGLRenderer, width: number, height: number, config: GlobeConfig): void {
  const h = Math.max(height, 1)
  camera.aspect = width / h
  // Keep the orbit angle; only the distance follows the size and zoom.
  camera.position.setLength(fitDistance(camera.aspect, config.zoom))
  // Slides the picture rather than the globe, so turning still pivots on its centre.
  camera.setViewOffset(width, h, -config.offsetX * width, -config.offsetY * h, width, h)
  camera.updateProjectionMatrix()

  // Writing a canvas's width clears and reallocates it, even to the same
  // value, so a zoom or offset change must not resize it. One call sets size
  // and ratio together, where setPixelRatio plus setSize would resize twice.
  const ratio = Math.min(window.devicePixelRatio, config.maxPixelRatio)
  renderer.getSize(size)
  if (size.x !== width || size.y !== h || renderer.getPixelRatio() !== ratio) renderer.setDrawingBufferSize(width, h, ratio)
}
