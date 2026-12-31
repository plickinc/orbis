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
  places(): readonly GlobeSpot<T>[]
}

/**
 * One part of the globe. Its settings arrive through `apply`, all of them on creation.
 */
export interface Layer {
  /** Rebuilds or updates only what depends on the settings that just changed. Called once with every setting on creation. */
  apply(changes: Changes): void
  /** Advances by `dt` seconds, once a frame. Layers with nothing to animate leave it out. */
  update?(dt: number): void
  /** Removes its meshes and frees their GPU resources. */
  dispose(): void
}
