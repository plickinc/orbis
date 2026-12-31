import type { DotPlacement, GlobeConfig } from './GlobeConfig'

/** The heading a setting sits under, for building a settings panel. */
export type SettingGroup = 'globe' | 'dots' | 'spots' | 'framing' | 'motion' | 'interaction' | 'running'

/** A number setting. Values past `min` or `max` are clamped to them. */
export interface NumberSetting {
  readonly kind: 'number'
  readonly group: SettingGroup
  /** Lowest value accepted. Unset means no floor. */
  readonly min?: number
  /** Highest value accepted. Unset means no ceiling. */
  readonly max?: number
  /** Whole numbers only; others are rounded. */
  readonly integer?: boolean
  /** `null` is a valid value (it means "unset"). */
  readonly nullable?: boolean
  /** A sensible slider for it: lowest, highest, step. Narrower than `min` to `max`. */
  readonly slider: readonly [min: number, max: number, step: number]
}

/** A CSS colour string. */
export interface ColorSetting {
  readonly kind: 'color'
  readonly group: SettingGroup
  /** `null` is a valid value (it means "none"). */
  readonly nullable?: boolean
}

/** On or off. */
export interface BooleanSetting {
  readonly kind: 'boolean'
  readonly group: SettingGroup
}

/** One of a fixed list of strings. */
export interface ChoiceSetting {
  readonly kind: 'choice'
  readonly group: SettingGroup
  readonly options: readonly string[]
}

/** A `{ lat, lon }` in degrees, or `null`. Latitude is clamped to -90 to 90. */
export interface PlaceSetting {
  readonly kind: 'place'
  readonly group: SettingGroup
}

/** What one setting accepts: how bad values are fixed, and how a panel should draw it. */
export type SettingSchema = NumberSetting | ColorSetting | BooleanSetting | ChoiceSetting | PlaceSetting

const number = (group: SettingGroup, slider: NumberSetting['slider'], limits: Pick<NumberSetting, 'min' | 'max' | 'integer' | 'nullable'> = {}): NumberSetting => ({
  kind: 'number',
  group,
  slider,
  ...limits,
})

/**
 * Every setting's type, limits and group. `globe.set()` uses it to clamp and
 * check values, and a settings panel can be generated from it.
 */
export const CONFIG_SCHEMA: { readonly [K in keyof GlobeConfig]: SettingSchema } = Object.freeze({
  showOcean: { kind: 'boolean', group: 'globe' },
  oceanColor: { kind: 'color', group: 'globe' },
  oceanOpacity: number('globe', [0, 1, 0.01], { min: 0, max: 1 }),
  oceanShading: number('globe', [0, 1, 0.01], { min: 0, max: 1 }),
  backgroundColor: { kind: 'color', group: 'globe', nullable: true },

  dotsOn: { kind: 'choice', group: 'dots', options: ['land', 'ocean', 'everywhere', 'none'] satisfies DotPlacement[] },
  // Fewer than 3 corners is no shape; more than 64 looks no rounder and costs vertices.
  dotSides: number('dots', [3, 32, 1], { min: 3, max: 64, integer: true }),
  dotRotation: number('dots', [0, 360, 1]),
  dotSize: number('dots', [0.02, 0.4, 0.01], { min: 0 }),
  // Zero would loop forever; the dot count grows with density squared, so cap it.
  dotDensity: number('dots', [0.25, 3, 0.05], { min: 0.05, max: 5 }),
  dotColor: { kind: 'color', group: 'dots' },
  dotHighlight: { kind: 'color', group: 'dots' },
  twinkleAmount: number('dots', [0, 1, 0.01], { min: 0, max: 1 }),
  twinkleSpeed: number('dots', [0, 5, 0.1]),
  twinkleLift: number('dots', [0, 3, 0.05], { min: 0, max: 3 }),
  twinkleGrow: number('dots', [0, 2, 0.05], { min: 0, max: 2 }),
  dotLift: number('dots', [0, 4, 0.05], { min: 0, max: 4 }),
  dotScatter: number('dots', [0, 4, 0.05], { min: 0, max: 4 }),
  dotOpacity: number('dots', [0, 1, 0.01], { min: 0, max: 1 }),

  litSpots: number('spots', [0, 30, 1], { min: 0, integer: true }),
  spotColor: { kind: 'color', group: 'spots' },
  spotSize: number('spots', [0.02, 0.6, 0.01], { min: 0 }),
  // Zero would hand off every frame. No ceiling: a huge value means "never swap".
  swapEvery: number('spots', [0.5, 15, 0.1], { min: 0.1 }),
  spotLift: number('spots', [0, 1, 0.01]),
  spotHoverLift: number('spots', [0, 1.5, 0.01]),
  riseDuration: number('spots', [0, 3, 0.05], { min: 0 }),

  // Zoom divides the camera distance, so it must stay above zero.
  zoom: number('framing', [0.3, 3, 0.01], { min: 0.05, max: 20 }),
  offsetX: number('framing', [-0.5, 0.5, 0.01], { min: -1, max: 1 }),
  offsetY: number('framing', [-0.5, 0.5, 0.01], { min: -1, max: 1 }),
  centerOn: { kind: 'place', group: 'framing' },
  tilt: number('framing', [-45, 45, 1], { min: -90, max: 90 }),

  spinSpeed: number('motion', [-30, 30, 0.1]),
  draggable: { kind: 'boolean', group: 'motion' },
  dragTiltLimit: number('motion', [0, 90, 1], { min: 0, max: 90 }),
  pressDepth: number('motion', [0, 4, 0.05]),

  minInteractiveWidth: number('interaction', [0, 1600, 1], { min: 0 }),
  hitRadius: number('interaction', [4, 48, 1], { min: 0 }),
  hoverGrace: number('interaction', [0, 1500, 10], { min: 0 }),

  seed: number('running', [0, 1000, 1], { nullable: true }),
  autoplay: { kind: 'boolean', group: 'running' },
  respectReducedMotion: { kind: 'boolean', group: 'running' },
  maxPixelRatio: number('running', [0.5, 3, 0.25], { min: 0.25, max: 4 }),
})
