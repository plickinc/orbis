import type { PerspectiveCamera } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { GlobeConfig } from '../config/GlobeConfig'

/** Drag to turn, no pan or zoom, with a gentle glide. */
export function createControls(camera: PerspectiveCamera, canvas: HTMLCanvasElement): OrbitControls {
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.05
  controls.enablePan = false
  controls.enableZoom = false
  return controls
}

/** Applies spin, drag and tilt limits for this frame. */
export function updateControls(controls: OrbitControls, config: GlobeConfig, state: { interactive: boolean; holding: boolean }, dt: number): void {
  const limit = (config.dragTiltLimit * Math.PI) / 180
  controls.minPolarAngle = Math.PI / 2 - limit
  controls.maxPolarAngle = Math.PI / 2 + limit
  controls.enableRotate = config.draggable && state.interactive
  // OrbitControls counts autoRotateSpeed in turns per minute.
  controls.autoRotateSpeed = (config.spinSpeed * 60) / 360
  controls.autoRotate = config.spinSpeed !== 0 && !state.holding
  controls.update(dt)
}
