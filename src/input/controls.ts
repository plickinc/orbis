import { MathUtils, type PerspectiveCamera } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { GlobeConfig } from '../config/GlobeConfig'

/** Share of the remaining glide spent in one frame at 60 fps. */
const DAMPING_AT_60_FPS = 0.05

/** What the pointer is doing this frame. */
export interface ControlsState {
  /** The viewport is wide enough for drag. */
  readonly interactive: boolean
  /** A spot is hovered or the globe is pressed, so it should hold still. */
  readonly holding: boolean
}

/** Drag to turn, no pan or zoom, with a gentle glide. */
export function createControls(camera: PerspectiveCamera, canvas: HTMLCanvasElement): OrbitControls {
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = DAMPING_AT_60_FPS
  controls.enablePan = false
  controls.enableZoom = false
  return controls
}

/**
 * Applies spin, drag and tilt limits, then advances the controls by `dt`
 * seconds. Reading the live config each frame costs a few multiplies, less
 * than tracking which settings changed.
 */
export function updateControls(controls: OrbitControls, config: GlobeConfig, state: ControlsState, dt: number): void {
  const limit = MathUtils.degToRad(config.dragTiltLimit)
  controls.minPolarAngle = Math.PI / 2 - limit
  controls.maxPolarAngle = Math.PI / 2 + limit
  controls.enableRotate = config.draggable && state.interactive
  // OrbitControls sets touch-action: none, which traps a phone's scroll on the
  // canvas. Vertical swipes always belong to the page.
  const touchAction = controls.enableRotate ? 'pan-y' : 'auto'
  const style = controls.domElement?.style
  if (style && style.touchAction !== touchAction) style.touchAction = touchAction
  // OrbitControls counts autoRotateSpeed in turns per minute.
  controls.autoRotateSpeed = config.spinSpeed / 6
  controls.autoRotate = config.spinSpeed !== 0 && !state.holding
  // OrbitControls damps by a fixed share per frame, so a glide would last half
  // as long at 120 Hz. Scaling the share by dt makes it last the same time anywhere.
  controls.dampingFactor = 1 - (1 - DAMPING_AT_60_FPS) ** (dt * 60)
  controls.update(dt)
}
