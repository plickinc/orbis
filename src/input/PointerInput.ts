import { Ray, Sphere, Vector3, type Mesh, type PerspectiveCamera } from 'three'
import type { GlobeConfig } from '../config/GlobeConfig'
import { DOT_RADIUS } from '../geo/coordinates'
import type { LitSpot, SpotLayer } from '../layers/SpotLayer'
import type { SharedUniforms } from '../shaders/SharedUniforms'
import type { GlobeEvents } from '../types'
import { easeInOut, easeOut, type Tweens } from '../util/Tweens'

/** A pointer that moves less than this, in px, between down and up is a click, not a drag. */
const CLICK_SLOP_PX = 6

/** What a screen reader says when the canvas takes focus, unless the page gave it an `aria-label`. */
const DEFAULT_LABEL = 'Globe. Arrow keys move between the highlighted places, Enter selects one.'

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

/** Where a press started, in viewport px. */
interface Press {
  readonly x: number
  readonly y: number
  readonly pointerId: number
}

/**
 * Pointer and keyboard input for the lit spots.
 *
 * - Mouse and pen: hovering a lit spot lifts it, holds the globe still and
 *   reports it; leaving starts a `hoverGrace` period so the pointer can reach
 *   a card drawn for it. Pressing bare globe pushes the dots out until release.
 * - Every pointer, touch included: a click or tap on a spot reports a click.
 * - Touch has no hover, so a tap stands in for it: a tap on a lit spot lifts
 *   and reports it, a tap anywhere else or a drag lets go. Sideways swipes turn
 *   the globe and vertical ones always scroll the page.
 * - Keyboard: with a hover or click handler, the canvas joins the tab order.
 *   Arrow keys move the hover between the spots in view, Enter or Space
 *   clicks, Escape lets go. A `tabindex`, `role` or `aria-label` already on
 *   the canvas is kept, so the page can opt out or relabel.
 *
 * Hover, press and drag need `interactive` (a viewport wider than
 * `minInteractiveWidth`); clicks and keys work at any width.
 */
export class PointerInput<T> {
  hovered: LitSpot<T> | null = null
  pressed = false

  private readonly listeners = new AbortController()
  private readonly ray = new Ray()
  private readonly bounds = new Sphere(new Vector3(), DOT_RADIUS)
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  /** The latest pointer position, handled once on the next frame however many moves arrive. */
  private readonly move = { x: 0, y: 0, queued: false }
  private press: Press | null = null
  private dragging = false
  private rect: DOMRect | null = null
  private viewportWidth = window.innerWidth
  private cursor = ''
  private hideTimer = 0
  private held = false
  private byKeyboard = false
  private readonly addedAttributes: string[] = []

  constructor(private readonly deps: PointerDeps<T>) {
    const { canvas } = deps
    const signal = this.listeners.signal
    canvas.addEventListener('pointerenter', this.onEnter, { signal })
    canvas.addEventListener('pointermove', this.onMove, { signal })
    canvas.addEventListener('pointerleave', this.onLeave, { signal })
    canvas.addEventListener('pointerdown', this.onDown, { signal })
    // On window, so a press released off the canvas still ends.
    window.addEventListener('pointerup', this.onUp, { signal })
    window.addEventListener('pointercancel', this.onCancel, { signal })
    // Capturing sees scrolls of any container, not only the page.
    window.addEventListener('scroll', this.onScroll, { signal, capture: true, passive: true })
    window.addEventListener('resize', this.onResize, { signal, passive: true })
    this.enableKeyboard()
  }

  /** Whether the viewport is wide enough for hover, press and drag. */
  get interactive(): boolean {
    return this.viewportWidth > this.deps.config.minInteractiveWidth
  }

  /** Handles the latest pointer move. Called once per frame. */
  update(): void {
    if (!this.move.queued) return
    this.move.queued = false
    this.byKeyboard = false
    if (this.dragging) {
      // A drag turns the globe, so the hovered spot slides away from its card.
      this.scheduleEnd()
      this.setCursor(this.deps.config.draggable ? 'grabbing' : '')
      return
    }
    const { x, y } = this.move
    const spot = this.spotAt(x, y)
    if (spot) this.startHover(spot)
    else this.scheduleEnd()
    this.setCursor(this.cursorFor(spot, x, y))
  }

  /**
   * Keeps the hover open, for example while the pointer or focus is on a card
   * drawn for it. `holdHover(false)` starts the grace period again.
   */
  holdHover(hold: boolean): void {
    this.held = hold
    if (hold) {
      this.move.queued = false
      this.cancelEnd()
    } else {
      this.scheduleEnd()
    }
  }

  /** Ends the hover now, for example when the spots are rebuilt. */
  readonly endHover = (): void => {
    this.cancelEnd()
    this.held = false
    this.byKeyboard = false
    if (!this.hovered) return
    this.hovered = null
    this.deps.spots.setHovered(null)
    this.deps.events.onSpotHover?.(null, null)
  }

  dispose(): void {
    const { canvas } = this.deps
    this.cancelEnd()
    this.listeners.abort()
    for (const name of this.addedAttributes) canvas.removeAttribute(name)
    canvas.style.cursor = ''
  }

  /** The canvas's box in the viewport, read once per layout change rather than on every move. */
  private get canvasRect(): DOMRect {
    return (this.rect ??= this.deps.canvas.getBoundingClientRect())
  }

  private spotAt(clientX: number, clientY: number): LitSpot<T> | null {
    const rect = this.canvasRect
    return this.deps.spots.pick(clientX - rect.left, clientY - rect.top, rect.width, rect.height, this.deps.camera)
  }

  /** Whether a viewport point is over the globe: one ray-sphere test, not a raycast of the ocean mesh. */
  private isOverGlobe(clientX: number, clientY: number): boolean {
    const { camera, ocean } = this.deps
    const rect = this.canvasRect
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1
    const ndcY = 1 - ((clientY - rect.top) / rect.height) * 2
    this.ray.origin.setFromMatrixPosition(camera.matrixWorld)
    this.ray.direction.set(ndcX, ndcY, 0.5).unproject(camera).sub(this.ray.origin).normalize()
    // Dot radius, so the outermost ring of dots counts as globe too.
    ocean.getWorldPosition(this.bounds.center)
    return this.ray.intersectsSphere(this.bounds)
  }

  private cursorFor(spot: LitSpot<T> | null, clientX: number, clientY: number): string {
    if (spot) return 'pointer'
    if (!this.deps.config.draggable || !this.isOverGlobe(clientX, clientY)) return ''
    return this.press ? 'grabbing' : 'grab'
  }

  private setCursor(cursor: string): void {
    if (cursor === this.cursor) return
    this.cursor = cursor
    this.deps.canvas.style.cursor = cursor
  }

  private startHover(spot: LitSpot<T>): void {
    this.cancelEnd()
    if (spot === this.hovered || !spot.place) return
    this.hovered = spot
    this.deps.spots.setHovered(spot)
    this.reportHover(spot)
  }

  /** Tells the page which spot is hovered and where it is in the viewport. */
  private reportHover(spot: LitSpot<T>): void {
    const { camera, spots, events } = this.deps
    if (!spot.place) return
    // A fresh read, so the card lands on the spot even after a layout shift.
    this.rect = null
    const rect = this.canvasRect
    const at = spots.project(spot, DOT_RADIUS, rect.width, rect.height, camera)
    events.onSpotHover?.(spot.place, at && { x: rect.left + at.x, y: rect.top + at.y })
  }

  private scheduleEnd(): void {
    if (!this.hovered || this.hideTimer || this.held || this.byKeyboard) return
    this.hideTimer = window.setTimeout(this.endHover, this.deps.config.hoverGrace)
  }

  private cancelEnd(): void {
    window.clearTimeout(this.hideTimer)
    this.hideTimer = 0
  }

  private extrude(to: number, delay: number): void {
    this.deps.tweens.to(this.deps.shared.u_extrusion, to, { duration: 0.6, delay, ease: to ? easeOut : easeInOut })
  }

  private release(): void {
    this.press = null
    this.dragging = false
    if (!this.pressed) return
    this.pressed = false
    this.extrude(0, 0.15)
  }

  private movedSincePress(event: PointerEvent): boolean {
    return !!this.press && Math.hypot(event.clientX - this.press.x, event.clientY - this.press.y) >= CLICK_SLOP_PX
  }

  private queueMove(event: PointerEvent): void {
    // Touch has no hover, and a finger dragging over spots should not light them.
    if (event.pointerType === 'touch' || !this.interactive) return
    this.move.x = event.clientX
    this.move.y = event.clientY
    this.move.queued = true
  }

  private enableKeyboard(): void {
    const { canvas, events } = this.deps
    // A tab stop that does nothing is worse than none.
    if (!events.onSpotHover && !events.onSpotClick) return
    this.setDefaultAttribute('tabindex', '0')
    // Lets screen readers pass arrow keys through, as maps do.
    this.setDefaultAttribute('role', 'application')
    this.setDefaultAttribute('aria-label', DEFAULT_LABEL)
    const signal = this.listeners.signal
    canvas.addEventListener('keydown', this.onKeyDown, { signal })
    canvas.addEventListener('focus', this.onFocus, { signal })
    canvas.addEventListener('blur', this.onBlur, { signal })
  }

  private setDefaultAttribute(name: string, value: string): void {
    if (this.deps.canvas.hasAttribute(name)) return
    this.deps.canvas.setAttribute(name, value)
    this.addedAttributes.push(name)
  }

  /** Moves the hover to the next spot in view, left to right, wrapping round. */
  private stepHover(direction: 1 | -1): boolean {
    const inView = this.spotsInView()
    if (!inView.length) return false
    const index = this.hovered ? inView.indexOf(this.hovered) : -1
    const next = index < 0 ? (direction > 0 ? 0 : inView.length - 1) : (index + direction + inView.length) % inView.length
    this.byKeyboard = true
    this.startHover(inView[next])
    return true
  }

  /** Lit spots facing the camera, ordered left to right on screen. */
  private spotsInView(): LitSpot<T>[] {
    const { spots, camera } = this.deps
    const { width, height } = this.canvasRect
    const inView: { spot: LitSpot<T>; x: number }[] = []
    for (const spot of spots.spots) {
      if (!spot.place || spot.mesh.material.uniforms.u_visible.value < 0.5) continue
      const at = spots.project(spot, DOT_RADIUS, width, height, camera)
      if (at) inView.push({ spot, x: at.x })
    }
    return inView.sort((a, b) => a.x - b.x).map((entry) => entry.spot)
  }

  private readonly onEnter = (): void => {
    this.rect = null
  }

  private readonly onMove = (event: PointerEvent): void => {
    if (event.pointerId === this.press?.pointerId && this.movedSincePress(event)) {
      this.dragging = true
      // A finger turning the globe slides the tapped spot away from its card.
      if (event.pointerType === 'touch' && this.hovered) this.endHover()
    }
    this.queueMove(event)
  }

  private readonly onLeave = (event: PointerEvent): void => {
    // A finger "leaves" after every tap; a tapped spot stays until the next tap or drag.
    if (event.pointerType === 'touch') return
    this.move.queued = false
    this.setCursor('')
    this.scheduleEnd()
  }

  private readonly onDown = (event: PointerEvent): void => {
    // Primary button only: a right click opens the context menu, not the spot.
    if (!event.isPrimary || event.button !== 0) return
    this.press = { x: event.clientX, y: event.clientY, pointerId: event.pointerId }
    this.dragging = false
    this.rect = null
    if (event.pointerType === 'touch' || !this.interactive) return
    const { config } = this.deps
    if (this.spotAt(event.clientX, event.clientY) || !this.isOverGlobe(event.clientX, event.clientY)) return
    if (config.draggable) this.setCursor('grabbing')
    if (!config.pressDepth || this.reducedMotion.matches) return
    this.pressed = true
    this.extrude(config.pressDepth, 0)
  }

  private readonly onUp = (event: PointerEvent): void => {
    if (event.pointerId !== this.press?.pointerId) return
    const isClick = !this.dragging && !this.movedSincePress(event)
    this.release()
    // Re-check where the button came up, so the cursor and hover are right without another move.
    this.queueMove(event)
    if (!isClick) return
    const spot = this.spotAt(event.clientX, event.clientY)
    if (event.pointerType === 'touch' && this.interactive) {
      if (spot?.place) this.startHover(spot)
      else this.endHover()
    }
    if (spot?.place) this.deps.events.onSpotClick?.(spot.place)
  }

  /** The browser took the gesture over, usually to scroll the page under a finger. */
  private readonly onCancel = (event: PointerEvent): void => {
    if (event.pointerId === this.press?.pointerId) this.release()
  }

  private readonly onScroll = (event: Event): void => {
    this.rect = null
    // Only a scroll that carries the canvas moves its spots away from a card.
    if (!this.hovered || !(event.target instanceof Node) || !event.target.contains(this.deps.canvas)) return
    // A keyboard hover stays put (focusing the canvas can scroll it into view), so its card follows.
    if (this.byKeyboard) this.reportHover(this.hovered)
    else this.endHover()
  }

  private readonly onResize = (): void => {
    this.rect = null
    this.viewportWidth = window.innerWidth
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const place = this.hovered?.place
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        if (!this.stepHover(1)) return
        break
      case 'ArrowLeft':
      case 'ArrowUp':
        if (!this.stepHover(-1)) return
        break
      case 'Enter':
      case ' ':
        if (!place) return
        this.deps.events.onSpotClick?.(place)
        break
      case 'Escape':
        if (!this.hovered) return
        this.endHover()
        break
      default:
        return
    }
    // Handled here, so the page does not scroll as well.
    event.preventDefault()
  }

  private readonly onFocus = (): void => {
    // A mouse click focuses the canvas too; only keyboard focus picks a spot.
    if (!this.hovered && this.deps.canvas.matches(':focus-visible')) this.stepHover(1)
  }

  private readonly onBlur = (): void => {
    if (!this.byKeyboard) return
    // A grace period, so focus can move into the card (which calls holdHover).
    this.byKeyboard = false
    this.scheduleEnd()
  }
}
