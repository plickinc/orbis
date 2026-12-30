import type { Group } from 'three'
import type { GlobeConfig } from '../config/GlobeConfig'
import type { Changes } from '../config/changes'
import type { SharedUniforms } from '../shaders/SharedUniforms'
import type { GlobeSpot } from '../types'
import type { Random } from '../util/createRandom'
import type { Tweens } from '../util/Tweens'

/** What every layer can see: the live settings and the pieces they share. */
export interface LayerContext<T = unknown> {
  readonly config: GlobeConfig
  /** Turns with the earth. Layers add their meshes here. */
  readonly group: Group
  readonly shared: SharedUniforms
  readonly tweens: Tweens
  /** Current random source; replaced when `seed` changes. */
  random(): Random
  /** Current places that can light up. */
  places(): GlobeSpot<T>[]
}

/**
 * One part of the globe. `apply` gets the settings that just changed and
 * rebuilds or updates only what depends on them. It is also called once with
 * every setting, on creation.
 */
export interface Layer {
  apply(changes: Changes): void
  update(dt: number, elapsed: number): void
  dispose(): void
}
