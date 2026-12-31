import { Mesh, Vector3, type BufferGeometry, type Camera } from 'three'
import { touches, type Changes, type ConfigKey } from '../config/changes'
import { DOT_RADIUS, dotKey, latLonToVector, snapToDot } from '../geo/coordinates'
import { dotGeometry } from '../geometry/dots'
import { createSpotMaterial, type SpotMaterial } from '../shaders/createSpotMaterial'
import type { GlobeSpot, ScreenPoint } from '../types'
import { exactColor } from '../util/exactColor'
import { easeIn } from '../util/Tweens'
import type { Layer, LayerContext } from './Layer'

/** Settings that relight every spot from scratch. Other spot settings update the lit spots in place. */
export const SPOT_REBUILD_KEYS: readonly ConfigKey[] = ['litSpots', 'dotDensity', 'seed']

/** Below the shell, hidden by the ocean, where a spot waits before rising. */
const SINK = -0.45
/** Seconds a spot waits under the globe between sinking and rising again. */
const RISE_DELAY = 0.2
/** Seconds before the first spot rises, and between each spot's rise after it. */
const FIRST_RISE = 0.4
const RISE_STAGGER = 0.25
/** Seconds before the first swap, so the opening rise plays out. */
const FIRST_SWAP = 2
/** Sinking is a little quicker than rising. */
const SINK_SHARE = 0.8
/** Seconds a hovered spot takes to lift or settle. */
const HOVER_DURATION = 0.3
/** Spots sit a hair above the dots, so they are never hidden by the one beneath. */
const SPOT_RADIUS = DOT_RADIUS + 0.01

/** One lit spot, showing one place at a time. */
export interface LitSpot<T> {
  readonly mesh: Mesh<BufferGeometry, SpotMaterial>
  place: GlobeSpot<T>
  /** The dot it covers, in degrees. */
  dot: readonly [lat: number, lon: number]
  /** Elapsed seconds at which it next hands off to another place. */
  nextSwap: number
}

/** A place and the dot it snaps to, worked out once per places or density change. */
interface Candidate<T> {
  readonly place: GlobeSpot<T>
  readonly dot: readonly [lat: number, lon: number]
  readonly key: string
}

/**
 * The lit spots. A few glow at once; every so often one sinks back into the
 * globe and rises again over another place. No two share a place or a dot.
 */
export class SpotLayer<T> implements Layer {
  readonly spots: LitSpot<T>[] = []
  /** Called after the spots are relit, so whoever shows a hover can end it. */
  onRebuild: (() => void) | null = null

  private readonly usedPlaces = new Set<string>()
  private readonly usedDots = new Set<string>()
  /** Reused by `assign`, so a swap allocates no list. */
  private readonly free: Candidate<T>[] = []
  private candidates: Candidate<T>[] = []
  private indexedPlaces: readonly GlobeSpot<T>[] | null = null
  private indexedDensity = 0
  private readonly point = new Vector3()
  private readonly screen = { x: 0, y: 0 }
  private hovered: LitSpot<T> | null = null
  private elapsed = 0

  constructor(private readonly ctx: LayerContext<T>) {}

  apply(changes: Changes): void {
    if (touches(changes, ...SPOT_REBUILD_KEYS)) {
      this.rebuild()
      return
    }
    if (touches(changes, 'dotSides', 'dotRotation', 'spotSize')) for (const spot of this.spots) this.shape(spot)
    if (touches(changes, 'swapEvery')) this.reschedule()
    if (touches(changes, 'spotLift', 'spotHoverLift')) this.relift()
    if (touches(changes, 'spotColor')) {
      for (const spot of this.spots) exactColor(this.ctx.config.spotColor, spot.mesh.material.uniforms.u_color.value)
    }
  }

  /** Clears every spot and lights a fresh set, for example after the places change. */
  rebuild(): void {
    this.clear()
    const { config, shared, places } = this.ctx
    const color = exactColor(config.spotColor)
    const count = Math.min(config.litSpots, places().length)
    for (let i = 0; i < count; i++) {
      const candidate = this.pickFree()
      if (!candidate) break
      this.claim(candidate)
      const mesh = new Mesh(this.geometryAt(candidate.dot), createSpotMaterial(shared, color))
      // Drawn after the dots, so a spot always covers the dot beneath it.
      mesh.renderOrder = 2
      const nextSwap = this.elapsed + FIRST_SWAP + config.swapEvery * (i + 1)
      const spot: LitSpot<T> = { mesh, place: candidate.place, dot: candidate.dot, nextSwap }
      this.spots.push(spot)
      this.ctx.group.add(mesh)
      this.rise(spot, FIRST_RISE + i * RISE_STAGGER)
    }
    this.onRebuild?.()
  }

  update(dt: number): void {
    this.elapsed += dt
    // Indexed, not for...of, so the frame loop allocates no iterator.
    for (let i = 0; i < this.spots.length; i++) {
      const spot = this.spots[i]
      if (this.elapsed >= spot.nextSwap) this.swap(spot)
      // A hidden spot costs no draw call at all.
      spot.mesh.visible = spot.mesh.material.uniforms.u_visible.value >= 0.5
    }
  }

  /** Lift the hovered spot higher, and keep it from swapping away. */
  setHovered(spot: LitSpot<T> | null): void {
    if (spot === this.hovered) return
    const { tweens, config } = this.ctx
    if (this.hovered) tweens.to(this.hovered.mesh.material.uniforms.u_lift, config.spotLift, { duration: HOVER_DURATION })
    if (spot) tweens.to(spot.mesh.material.uniforms.u_lift, config.spotHoverLift, { duration: HOVER_DURATION })
    this.hovered = spot
  }

  /** The visible spot nearest a canvas position, within the hit radius. Runs on mouse moves, so it allocates nothing. */
  pick(x: number, y: number, width: number, height: number, camera: Camera): LitSpot<T> | null {
    let nearest: LitSpot<T> | null = null
    let best = this.ctx.config.hitRadius ** 2
    this.ctx.group.updateWorldMatrix(true, false)
    for (const spot of this.spots) {
      const { u_visible, u_lift } = spot.mesh.material.uniforms
      if (u_visible.value < 0.5 || !this.toScreen(spot, SPOT_RADIUS + u_lift.value, width, height, camera)) continue
      const distance = (this.screen.x - x) ** 2 + (this.screen.y - y) ** 2
      if (distance < best) {
        best = distance
        nearest = spot
      }
    }
    return nearest
  }

  /** Where a spot is on the canvas, or null when it is round the back. */
  project(spot: LitSpot<T>, radius: number, width: number, height: number, camera: Camera): ScreenPoint | null {
    this.ctx.group.updateWorldMatrix(true, false)
    return this.toScreen(spot, radius, width, height, camera) ? { ...this.screen } : null
  }

  dispose(): void {
    this.clear()
    this.candidates = []
    this.indexedPlaces = null
  }

  /** Writes a spot's canvas position into `screen`; false when it is past the horizon. Expects a fresh group matrix. */
  private toScreen(spot: LitSpot<T>, radius: number, width: number, height: number, camera: Camera): boolean {
    const p = latLonToVector(spot.dot[0], spot.dot[1], radius, this.point).applyMatrix4(this.ctx.group.matrixWorld)
    // Past the horizon: the line of sight meets the sphere first.
    if (p.dot(p) >= p.dot(camera.position)) return false
    p.project(camera)
    this.screen.x = ((p.x + 1) / 2) * width
    this.screen.y = ((1 - p.y) / 2) * height
    return true
  }

  private clear(): void {
    for (const spot of this.spots) this.disposeSpot(spot)
    this.spots.length = 0
    this.usedPlaces.clear()
    this.usedDots.clear()
    this.hovered = null
  }

  private disposeSpot({ mesh }: LitSpot<T>): void {
    // A pending sink would otherwise reassign a spot that no longer exists.
    this.ctx.tweens.kill(mesh.material.uniforms.u_lift)
    this.ctx.tweens.kill(mesh.material.uniforms.u_visible)
    this.ctx.group.remove(mesh)
    mesh.geometry.dispose()
    mesh.material.dispose()
  }

  /** Each place's dot, snapped once rather than on every swap. */
  private indexed(): Candidate<T>[] {
    const places = this.ctx.places()
    const density = this.ctx.config.dotDensity
    if (places !== this.indexedPlaces || density !== this.indexedDensity) {
      this.candidates = places.map((place) => {
        const dot = snapToDot(place.lat, place.lon, density)
        return { place, dot, key: dotKey(dot) }
      })
      this.indexedPlaces = places
      this.indexedDensity = density
    }
    return this.candidates
  }

  private isFree(candidate: Candidate<T>): boolean {
    return !this.usedPlaces.has(candidate.place.id) && !this.usedDots.has(candidate.key)
  }

  private hasFree(): boolean {
    for (const candidate of this.indexed()) if (this.isFree(candidate)) return true
    return false
  }

  /** A random place that is not lit and whose dot is not lit. Keeps places' order, so a seed picks the same ones. */
  private pickFree(): Candidate<T> | null {
    const { free } = this
    free.length = 0
    for (const candidate of this.indexed()) if (this.isFree(candidate)) free.push(candidate)
    const picked = free.length ? free[Math.floor(this.ctx.random()() * free.length)] : null
    free.length = 0
    return picked
  }

  private claim(candidate: Candidate<T>): void {
    this.usedPlaces.add(candidate.place.id)
    this.usedDots.add(candidate.key)
  }

  /** Moves a lit spot to another place, freeing the one it leaves. */
  private move(spot: LitSpot<T>, candidate: Candidate<T>): void {
    this.usedPlaces.delete(spot.place.id)
    this.usedDots.delete(dotKey(spot.dot))
    this.claim(candidate)
    spot.place = candidate.place
    spot.dot = candidate.dot
    this.shape(spot)
  }

  /** A spot's polygon at `dot`: the dots' shape at the spot's size. */
  private geometryAt([lat, lon]: readonly [number, number]): BufferGeometry {
    const { dotSides, dotRotation, spotSize } = this.ctx.config
    return dotGeometry(latLonToVector(lat, lon, SPOT_RADIUS, this.point), { sides: dotSides, rotation: dotRotation, size: spotSize })
  }

  /** Redraws a spot after its dot or the shape settings change. */
  private shape(spot: LitSpot<T>): void {
    spot.mesh.geometry.dispose()
    spot.mesh.geometry = this.geometryAt(spot.dot)
  }

  /** Comes up out of the globe rather than fading in. */
  private rise(spot: LitSpot<T>, delay: number): void {
    const { u_lift, u_visible } = spot.mesh.material.uniforms
    const { tweens, config } = this.ctx
    u_lift.value = SINK
    tweens.to(u_visible, 1, { delay })
    tweens.to(u_lift, config.spotLift, { duration: config.riseDuration, delay })
  }

  /** Seconds one full hand-off takes: sink, wait, rise. */
  private swapDuration(): number {
    return this.ctx.config.riseDuration * (1 + SINK_SHARE) + RISE_DELAY
  }

  private swap(spot: LitSpot<T>): void {
    const { config, tweens } = this.ctx
    // Never before this hand-off ends, or a short `swapEvery` would cut every rise short.
    spot.nextSwap = this.elapsed + Math.max(config.swapEvery * this.spots.length, this.swapDuration())
    if (spot === this.hovered || !this.hasFree()) return
    const { u_lift, u_visible } = spot.mesh.material.uniforms
    tweens.to(u_lift, SINK, {
      duration: config.riseDuration * SINK_SHARE,
      ease: easeIn,
      onComplete: () => {
        u_visible.value = 0
        const candidate = this.pickFree()
        if (candidate) this.move(spot, candidate)
        this.rise(spot, RISE_DELAY)
      },
    })
  }

  /** Brings the swap timetable in line with a new `swapEvery`, without cutting a hand-off short. */
  private reschedule(): void {
    const { swapEvery } = this.ctx.config
    this.spots.forEach((spot, i) => {
      const next = this.elapsed + Math.max(swapEvery * (i + 1), this.swapDuration())
      spot.nextSwap = Math.min(spot.nextSwap, next)
    })
  }

  /** Moves standing spots to a new lift. Hidden ones pick it up when they next rise. */
  private relift(): void {
    const { tweens, config } = this.ctx
    for (const spot of this.spots) {
      const { u_lift, u_visible } = spot.mesh.material.uniforms
      if (spot === this.hovered) tweens.to(u_lift, config.spotHoverLift, { duration: HOVER_DURATION })
      else if (u_visible.value >= 0.5) tweens.to(u_lift, config.spotLift, { duration: HOVER_DURATION })
    }
  }
}
