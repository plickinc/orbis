import { BufferGeometry, Mesh, Vector3, type Camera } from 'three'
import { touches, type Changes } from '../config/changes'
import { DOT_RADIUS, dotKey, latLonToVector, snapToDot } from '../geo/coordinates'
import { dotGeometry } from '../geometry/dots'
import { createSpotMaterial, type SpotMaterial } from '../shaders/createSpotMaterial'
import type { GlobeSpot, ScreenPoint } from '../types'
import { exactColor } from '../util/exactColor'
import { easeIn } from '../util/Tweens'
import type { Layer, LayerContext } from './Layer'

/** Below the shell, hidden by the ocean, where a spot waits before rising. */
const SINK = -0.45

/** One lit spot, showing one place at a time. */
export interface LitSpot<T> {
  mesh: Mesh<BufferGeometry, SpotMaterial>
  place: GlobeSpot<T> | null
  dot: [lat: number, lon: number]
  nextSwap: number
}

/**
 * The lit spots. A few glow at once; every so often one sinks back into the
 * globe and rises again over another place. No two share a place or a dot.
 */
export class SpotLayer<T> implements Layer {
  spots: LitSpot<T>[] = []
  private readonly usedPlaces = new Set<string>()
  private readonly usedDots = new Set<string>()
  private readonly point = new Vector3()
  private hovered: LitSpot<T> | null = null
  private elapsed = 0

  constructor(private readonly ctx: LayerContext<T>) {}

  apply(changes: Changes): void {
    if (touches(changes, 'litSpots', 'dotSides', 'dotRotation', 'dotDensity', 'spotSize', 'swapEvery', 'seed')) this.rebuild()
    else if (touches(changes, 'spotColor')) for (const s of this.spots) exactColor(this.ctx.config.spotColor, s.mesh.material.uniforms.u_color.value)
  }

  /** Clears every spot and lights a fresh set, for example after the places change. */
  rebuild(): void {
    this.clear()
    const { config, shared, places } = this.ctx
    const color = exactColor(config.spotColor)
    const count = Math.min(config.litSpots, places().length)
    for (let i = 0; i < count; i++) {
      const mesh = new Mesh(new BufferGeometry(), createSpotMaterial(shared, color))
      // Drawn after the dots, so a spot always covers the dot beneath it.
      mesh.renderOrder = 2
      const spot: LitSpot<T> = { mesh, place: null, dot: [0, 0], nextSwap: this.elapsed + 2 + config.swapEvery * (i + 1) }
      if (!this.assign(spot)) {
        this.disposeMesh(mesh)
        break
      }
      this.spots.push(spot)
      this.ctx.group.add(mesh)
      this.rise(spot, 0.4 + i * 0.25)
    }
  }

  update(_dt: number, elapsed: number): void {
    this.elapsed = elapsed
    for (const spot of this.spots) if (elapsed >= spot.nextSwap) this.swap(spot)
  }

  /** Lift the hovered spot higher, and keep it from swapping away. */
  setHovered(spot: LitSpot<T> | null): void {
    if (spot === this.hovered) return
    const { tweens, config } = this.ctx
    if (this.hovered) tweens.to(this.hovered.mesh.material.uniforms.u_lift, config.spotLift, { duration: 0.3 })
    if (spot) tweens.to(spot.mesh.material.uniforms.u_lift, config.spotHoverLift, { duration: 0.3 })
    this.hovered = spot
  }

  /** The visible spot nearest a canvas position, within the hit radius. */
  pick(x: number, y: number, width: number, height: number, camera: Camera): LitSpot<T> | null {
    let nearest: LitSpot<T> | null = null
    let best = this.ctx.config.hitRadius
    for (const spot of this.spots) {
      const { u_visible, u_lift } = spot.mesh.material.uniforms
      if (u_visible.value < 0.5) continue
      const at = this.project(spot, DOT_RADIUS + u_lift.value, width, height, camera)
      const distance = at ? Math.hypot(at.x - x, at.y - y) : Infinity
      if (distance < best) {
        best = distance
        nearest = spot
      }
    }
    return nearest
  }

  /** Where a spot is on the canvas, or null when it is round the back. */
  project(spot: LitSpot<T>, radius: number, width: number, height: number, camera: Camera): ScreenPoint | null {
    const p = this.ctx.group.localToWorld(latLonToVector(spot.dot[0], spot.dot[1], radius, this.point))
    // Past the horizon: the line of sight meets the sphere first.
    if (p.dot(p) >= p.dot(camera.position)) return null
    p.project(camera)
    return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height }
  }

  dispose(): void {
    this.clear()
  }

  private clear(): void {
    for (const spot of this.spots) this.disposeMesh(spot.mesh)
    this.spots = []
    this.usedPlaces.clear()
    this.usedDots.clear()
    this.hovered = null
  }

  private disposeMesh(mesh: Mesh<BufferGeometry, SpotMaterial>): void {
    for (const uniform of Object.values(mesh.material.uniforms)) {
      if (uniform !== this.ctx.shared.u_extrusion) this.ctx.tweens.kill(uniform)
    }
    this.ctx.group.remove(mesh)
    mesh.geometry.dispose()
    mesh.material.dispose()
  }

  private dotFor(place: GlobeSpot<T>): [number, number] {
    return snapToDot(place.lat, place.lon, this.ctx.config.dotDensity)
  }

  private isFree(place: GlobeSpot<T>): boolean {
    return !this.usedPlaces.has(place.id) && !this.usedDots.has(dotKey(this.dotFor(place)))
  }

  /** Move a spot to a random free place whose dot isn't lit yet. */
  private assign(spot: LitSpot<T>): boolean {
    const free = this.ctx.places().filter((p) => this.isFree(p))
    if (!free.length) return false
    const place = free[Math.floor(this.ctx.random()() * free.length)]
    if (spot.place) {
      this.usedPlaces.delete(spot.place.id)
      this.usedDots.delete(dotKey(spot.dot))
    }
    spot.place = place
    spot.dot = this.dotFor(place)
    this.usedPlaces.add(place.id)
    this.usedDots.add(dotKey(spot.dot))
    const { config } = this.ctx
    spot.mesh.geometry.dispose()
    spot.mesh.geometry = dotGeometry(latLonToVector(spot.dot[0], spot.dot[1], DOT_RADIUS + 0.01), {
      sides: config.dotSides,
      rotation: config.dotRotation,
      size: config.spotSize,
    })
    return true
  }

  /** Comes up out of the globe rather than fading in. */
  private rise(spot: LitSpot<T>, delay: number): void {
    const { u_lift, u_visible } = spot.mesh.material.uniforms
    u_lift.value = SINK
    this.ctx.tweens.to(u_visible, 1, { delay })
    this.ctx.tweens.to(u_lift, this.ctx.config.spotLift, { duration: this.ctx.config.riseDuration, delay })
  }

  private swap(spot: LitSpot<T>): void {
    spot.nextSwap = this.elapsed + this.ctx.config.swapEvery * this.spots.length
    if (spot === this.hovered || !this.ctx.places().some((p) => this.isFree(p))) return
    const { u_lift, u_visible } = spot.mesh.material.uniforms
    this.ctx.tweens.to(u_lift, SINK, {
      duration: this.ctx.config.riseDuration * 0.8,
      ease: easeIn,
      onComplete: () => {
        u_visible.value = 0
        this.assign(spot)
        this.rise(spot, 0.2)
      },
    })
  }
}
