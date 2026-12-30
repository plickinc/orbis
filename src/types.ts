import type { GlobeConfig } from './config/GlobeConfig'

/** A place on the globe that can light up. */
export interface GlobeSpot<T = unknown> {
  id: string
  lat: number
  lon: number
  /** Anything you want handed back in the hover and click callbacks. */
  data?: T
}

/** Viewport coordinates, in CSS px. */
export interface ScreenPoint {
  x: number
  y: number
}

export interface GlobeEvents<T = unknown> {
  /**
   * A lit spot was hovered, with where it is on screen; or the hover ended
   * (`null`), a short grace period after the pointer left. See `holdHover`.
   */
  onSpotHover?: (spot: GlobeSpot<T> | null, at: ScreenPoint | null) => void
  /** A lit spot was clicked. */
  onSpotClick?: (spot: GlobeSpot<T>) => void
}

export interface GlobeOptions<T = unknown> extends Partial<GlobeConfig>, GlobeEvents<T> {
  /** Places that can light up. The globe turns to face them on start. */
  spots?: GlobeSpot<T>[]
}

export interface Globe<T = unknown> {
  /** Change any settings, or the spots, while it runs. Only what changed is rebuilt. */
  set(changes: Partial<GlobeConfig> & { spots?: GlobeSpot<T>[] }): void
  /** The settings in effect right now. */
  readonly config: Readonly<GlobeConfig>
  /** Advance by `seconds` and draw one frame. For `autoplay: false`, recordings and tests. */
  step(seconds: number): void
  /**
   * Keep the current hover open, for example while the pointer is over a card
   * you drew for it. `holdHover(false)` starts the grace period again.
   */
  holdHover(hold: boolean): void
  /** Stop and free every GPU resource. */
  destroy(): void
}
