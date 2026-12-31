import type { GlobeConfig } from './config/GlobeConfig'

/** A point on the earth, in degrees. North and east are positive. */
export interface LatLon {
  /** Degrees north of the equator, -90 to 90. */
  readonly lat: number
  /** Degrees east of Greenwich, -180 to 180. */
  readonly lon: number
}

/**
 * A place on the globe that can light up. `T` is the type of `data`, handed
 * back to you in the hover and click callbacks.
 *
 * ```ts
 * const spot: GlobeSpot<{ name: string }> = { id: 'nyc', lat: 40.7, lon: -74, data: { name: 'New York' } }
 * ```
 */
export interface GlobeSpot<T = unknown> extends LatLon {
  /** Unique among the spots. Two spots with one id never light at once. */
  readonly id: string
  /** Anything you want handed back in the hover and click callbacks. */
  readonly data?: T
}

/** Viewport coordinates, in CSS px, ready for `position: fixed`. */
export interface ScreenPoint {
  readonly x: number
  readonly y: number
}

/** Callbacks for what visitors do with the lit spots. */
export interface GlobeEvents<T = unknown> {
  /**
   * A lit spot was hovered, with where it is on screen; or the hover ended
   * (both `null`), `hoverGrace` milliseconds after the pointer left. See `holdHover`.
   */
  onSpotHover?: (spot: GlobeSpot<T> | null, at: ScreenPoint | null) => void
  /** A lit spot was clicked. */
  onSpotClick?: (spot: GlobeSpot<T>) => void
}

/**
 * What `globe.set()` takes: any settings, plus the spots. Leave a key out (or
 * pass `undefined`) to keep its current value.
 */
export interface GlobeSettings<T = unknown> extends Partial<GlobeConfig> {
  /** Places that can light up. Replacing them relights the globe and turns it to face them. */
  spots?: readonly GlobeSpot<T>[]
}

/** What `createGlobe` takes: any settings, the spots, and the callbacks. */
export interface GlobeOptions<T = unknown> extends GlobeSettings<T>, GlobeEvents<T> {}

/** A running globe, returned by `createGlobe`. */
export interface Globe<T = unknown> {
  /**
   * Change any settings, the spots or the callbacks while it runs. Only what
   * changed is rebuilt. Numbers are clamped to their limits and invalid values
   * are ignored with a warning.
   */
  set(settings: GlobeOptions<T>): void
  /** The settings in effect right now, after clamping. Read-only: change them with `set()`. */
  readonly config: Readonly<GlobeConfig>
  /** Advance by `seconds` and draw one frame. For `autoplay: false`, recordings and tests. */
  step(seconds: number): void
  /**
   * Keep the current hover open, for example while the pointer is over a card
   * you drew for it. `holdHover(false)` starts the grace period again.
   */
  holdHover(hold: boolean): void
  /** Stop, free every GPU resource and remove every listener. The globe cannot be used after. */
  destroy(): void
}
