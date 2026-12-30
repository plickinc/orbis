import type { GlobeConfig } from './GlobeConfig'

/** The name of a ready-made look in `PRESETS`. */
export type PresetName = 'minimal' | 'sphere' | 'floating' | 'still' | 'fine' | 'round' | 'square'

/**
 * Ready-made looks. Each sets only a few settings, so they stack and you can
 * still override anything:
 *
 * ```ts
 * createGlobe(canvas, { ...PRESETS.floating, ...PRESETS.round, dotColor: '#fff' })
 * globe.set(PRESETS.still)
 * ```
 */
export const PRESETS: { readonly [N in PresetName]: Readonly<Partial<GlobeConfig>> } = Object.freeze({
  /** Just the dotted globe: no lit spots, no twinkle, no press. */
  minimal: { litSpots: 0, twinkleAmount: 0, pressDepth: 0 },
  /** Just the ball: no dots and no spots. */
  sphere: { dotsOn: 'none', litSpots: 0 },
  /** The dots with no sphere under them, hanging in space. */
  floating: { showOcean: false },
  /** Nothing moves on its own, for `prefers-reduced-motion`. Spots light once and stay. */
  still: { spinSpeed: 0, twinkleAmount: 0, pressDepth: 0, riseDuration: 0, swapEvery: 1e9 },
  /** Twice the dots at half the size. */
  fine: { dotDensity: 2, dotSize: 0.06, spotSize: 0.09 },
  /** Round dots. */
  round: { dotSides: 32 },
  /** Square dots. */
  square: { dotSides: 4, dotRotation: 45 },
})
