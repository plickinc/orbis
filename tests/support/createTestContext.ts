import { Group } from 'three'
import { applyChanges, resolveConfig, touches, type Changes } from '../../src/config/changes'
import type { GlobeConfig } from '../../src/config/GlobeConfig'
import type { LayerContext } from '../../src/layers/Layer'
import { createSharedUniforms } from '../../src/shaders/SharedUniforms'
import type { GlobeSpot } from '../../src/types'
import { createRandom, type Random } from '../../src/util/createRandom'
import { Tweens } from '../../src/util/Tweens'

/** A layer context with no renderer, plus `change`, which edits the settings the way `globe.set()` does. */
export interface TestContext extends LayerContext {
  readonly config: GlobeConfig
  /** Writes `patch` into the settings and returns what changed, reseeding when `seed` changes. */
  change(patch: Partial<GlobeConfig>): Changes
}

/** Everything a layer needs to run in Node. Seeded (default 1) so every run is the same. */
export function createTestContext(options: Partial<GlobeConfig> = {}, places: readonly GlobeSpot[] = []): TestContext {
  const config = resolveConfig({ seed: 1, ...options })
  let random: Random = createRandom(config.seed ?? undefined)
  return {
    config,
    group: new Group(),
    shared: createSharedUniforms(),
    tweens: new Tweens(),
    random: () => random,
    places: () => places,
    change(patch) {
      const changes = applyChanges(config, patch)
      if (touches(changes, 'seed')) random = createRandom(config.seed ?? undefined)
      return changes
    },
  }
}
