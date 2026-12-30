import { Raycaster, Vector2, type Mesh, type PerspectiveCamera } from 'three'
import type { GlobeConfig } from '../config/GlobeConfig'
import { DOT_RADIUS } from '../geo/coordinates'
import type { LitSpot, SpotLayer } from '../layers/SpotLayer'
import type { SharedUniforms } from '../shaders/SharedUniforms'
import type { GlobeEvents } from '../types'
import { easeInOut, easeOut, type Tweens } from '../util/Tweens'

/** A pointer that moves less than this between down and up is a click. */
const CLICK_SLOP_PX = 6

export interface PointerDeps<T> {
  canvas: HTMLCanvasElement
  camera: PerspectiveCamera
  ocean: Mesh
  spots: SpotLayer<T>
  shared: SharedUniforms
  tweens: Tweens
  config: GlobeConfig
  events: GlobeEvents<T>
}

/**
 * Mouse input. Hovering a lit spot lifts it, holds the globe still and reports
 * it; leaving starts a short grace period so the pointer can reach a card
 * drawn for it. Clicking a spot reports a click. Pressing on bare globe pushes
 * every dot outward until release. Touch is left alone, so phones scroll.
 */
export class PointerInput<T> {
  hovered: LitSpot<T> | null = null
  pressed = false

  private readonly raycaster = new Raycaster()
  private readonly ndc = new Vector2()
  private queuedMove: PointerEvent | null = null
  private downAt: { x: number; y: number } | null = null
  private hideTimer = 0
  private held = false
  private overGlobe = false

  constructor(private readonly deps: PointerDeps<T>) {
    const { canvas } = deps
    canvas.addEventListener('pointermove', this.onMove)
    canvas.addEventListener('pointerleave', this.onLeave)
    canvas.addEventListener('pointerdown', this.onDown)
    window.addEventListener('pointerup', this.onUp)
    window.addEventListener('scroll', this.endHover, { passive: true })
  }

  /** Whether the viewport is wide enough for hover and drag. */
  get interactive(): boolean {
    return window.innerWidth > this.deps.config.minInteractiveWidth
  }

  /** Handles the latest mouse move once per frame, however many arrived. */
  update(): void {
    if (!this.queuedMove) return
    const event = this.queuedMove
    this.queuedMove = null
    const spot = this.spotAt(event)
    if (spot) this.startHover(spot)
    else this.scheduleEnd()
    this.deps.canvas.style.cursor = this.pressed ? 'grabbing' : spot || this.overGlobe ? 'pointer' : 'default'
  }

  holdHover(hold: boolean): void {
    this.held = hold
    if (hold) {
      this.queuedMove = null
      this.cancelEnd()
    } else {
      this.scheduleEnd()
    }
  }

  /** Ends the hover now, for example when the spots are rebuilt. */
  readonly endHover = (): void => {
    this.cancelEnd()
    this.held = false
    if (!this.hovered) return
    this.hovered = null
    this.deps.spots.setHovered(null)
    this.deps.events.onSpotHover?.(null, null)
  }

  dispose(): void {
    const { canvas } = this.deps
    this.cancelEnd()
    canvas.removeEventListener('pointermove', this.onMove)
    canvas.removeEventListener('pointerleave', this.onLeave)
    canvas.removeEventListener('pointerdown', this.onDown)
    window.removeEventListener('pointerup', this.onUp)
    window.removeEventListener('scroll', this.endHover)
  }

  private spotAt(event: PointerEvent): LitSpot<T> | null {
    const { canvas, camera, ocean, spots } = this.deps
    const rect = canvas.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    this.ndc.set((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.ndc, camera)
    this.overGlobe = this.raycaster.intersectObject(ocean, false).length > 0
    return spots.pick(x, y, rect.width, rect.height, camera)
  }

  private startHover(spot: LitSpot<T>): void {
    this.cancelEnd()
    if (spot === this.hovered || !spot.place) return
    const { canvas, camera, spots, events } = this.deps
    this.hovered = spot
    spots.setHovered(spot)
    const rect = canvas.getBoundingClientRect()
    const at = spots.project(spot, DOT_RADIUS, rect.width, rect.height, camera)
    events.onSpotHover?.(spot.place, at && { x: rect.left + at.x, y: rect.top + at.y })
  }

  private scheduleEnd(): void {
    if (!this.hovered || this.hideTimer || this.held) return
    this.hideTimer = window.setTimeout(this.endHover, this.deps.config.hoverGrace)
  }

  private cancelEnd(): void {
    window.clearTimeout(this.hideTimer)
    this.hideTimer = 0
  }

  private extrude(to: number, delay: number): void {
    this.deps.tweens.to(this.deps.shared.u_extrusion, to, { duration: 0.6, delay, ease: to ? easeOut : easeInOut })
  }

  private readonly onMove = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && this.interactive) this.queuedMove = event
  }

  private readonly onLeave = (): void => {
    this.queuedMove = null
    this.deps.canvas.style.cursor = 'default'
    this.scheduleEnd()
  }

  private readonly onDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || !this.interactive) return
    this.downAt = { x: event.clientX, y: event.clientY }
    if (this.spotAt(event) || !this.overGlobe || !this.deps.config.pressDepth) return
    this.pressed = true
    this.extrude(this.deps.config.pressDepth, 0)
    this.deps.canvas.style.cursor = 'grabbing'
  }

  private readonly onUp = (event: PointerEvent): void => {
    const isClick = this.downAt && Math.hypot(event.clientX - this.downAt.x, event.clientY - this.downAt.y) < CLICK_SLOP_PX
    this.downAt = null
    if (this.pressed) {
      this.pressed = false
      this.extrude(0, 0.15)
    }
    if (!isClick) return
    const spot = this.spotAt(event)
    if (spot?.place) this.deps.events.onSpotClick?.(spot.place)
  }
}
