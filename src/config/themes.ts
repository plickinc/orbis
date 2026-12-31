import type { GlobeConfig } from './GlobeConfig'

/** The name of a colour theme in `THEMES`. */
export type ThemeName =
  | 'plick'
  | 'paper'
  | 'mint'
  | 'sky'
  | 'frost'
  | 'solar'
  | 'rose'
  | 'synthwave'
  | 'deepSea'
  | 'sunset'
  | 'sequin'
  | 'glass'
  | 'terminal'

/**
 * Colour themes. Each sets the background, the ocean, the dots and the spots
 * as one palette (and a dot shape where the look needs it), so it stacks with
 * `PRESETS` and anything you set after it:
 *
 * ```ts
 * createGlobe(canvas, { ...THEMES.frost, ...PRESETS.fine })
 * globe.set(THEMES.terminal)
 * ```
 *
 * A theme sets every colour, so switching themes with `set()` replaces the
 * last one completely.
 */
export const THEMES: { readonly [N in ThemeName]: Readonly<Partial<GlobeConfig>> } = Object.freeze({
  /** The plick.com globe: deep navy, blue dots, orange spots. */
  plick: { backgroundColor: '#0f1628', showOcean: true, oceanColor: '#1a2744', oceanOpacity: 0.9, dotsOn: 'land', dotSides: 5, dotRotation: 0, dotColor: '#1f3b80', dotHighlight: '#4a71d3', spotColor: '#ff533d' },

  /** Warm paper white with ink dots. */
  paper: { backgroundColor: '#f6f3ec', showOcean: true, oceanColor: '#fffdf8', oceanOpacity: 1, dotsOn: 'land', dotSides: 32, dotRotation: 0, dotColor: '#d9d2c3', dotHighlight: '#4a4438', spotColor: '#ff533d' },
  /** Soft mint with deep teal dots. */
  mint: { backgroundColor: '#e6f2ee', showOcean: true, oceanColor: '#f7fbf9', oceanOpacity: 1, dotsOn: 'land', dotSides: 32, dotRotation: 0, dotColor: '#a9d4c6', dotHighlight: '#0f766e', spotColor: '#f97316' },
  /** Pale sky with cobalt dots. */
  sky: { backgroundColor: '#eaf1fb', showOcean: true, oceanColor: '#f8fbff', oceanOpacity: 1, dotsOn: 'land', dotSides: 32, dotRotation: 0, dotColor: '#b8cbe8', dotHighlight: '#1d4ed8', spotColor: '#e11d48' },

  /** Arctic slate and ice blue. */
  frost: { backgroundColor: '#2e3440', showOcean: true, oceanColor: '#3b4252', oceanOpacity: 1, dotsOn: 'land', dotSides: 32, dotRotation: 0, dotColor: '#5e81ac', dotHighlight: '#88c0d0', spotColor: '#ebcb8b' },
  /** Deep teal with hexagon dots and amber spots. */
  solar: { backgroundColor: '#002b36', showOcean: true, oceanColor: '#073642', oceanOpacity: 1, dotsOn: 'land', dotSides: 6, dotRotation: 0, dotColor: '#1b6a8f', dotHighlight: '#2aa198', spotColor: '#b58900' },
  /** Dusky violet with rose dots and gold spots. */
  rose: { backgroundColor: '#191724', showOcean: true, oceanColor: '#1f1d2e', oceanOpacity: 1, dotsOn: 'land', dotSides: 32, dotRotation: 0, dotColor: '#524f67', dotHighlight: '#ebbcba', spotColor: '#f6c177' },

  /** Neon violet on a see-through indigo globe, white spots. */
  synthwave: { backgroundColor: '#0a0418', showOcean: true, oceanColor: '#14063a', oceanOpacity: 0.7, dotsOn: 'land', dotSides: 32, dotRotation: 0, dotColor: '#b026ff', dotHighlight: '#ff3df0', spotColor: '#ffffff' },
  /** The map inside out: glowing cyan seas, dark continents, amber spots. */
  deepSea: { backgroundColor: '#021a26', showOcean: true, oceanColor: '#05344a', oceanOpacity: 1, dotsOn: 'ocean', dotSides: 32, dotRotation: 0, dotColor: '#0b7a96', dotHighlight: '#6ef3ff', spotColor: '#ffb000' },
  /** Coral and gold on deep plum, white spots. */
  sunset: { backgroundColor: '#1f0a2b', showOcean: true, oceanColor: '#4a1260', oceanOpacity: 1, dotsOn: 'land', dotSides: 32, dotRotation: 0, dotColor: '#ff4d6d', dotHighlight: '#ffc145', spotColor: '#ffffff' },
  /** Gold sequins on navy velvet, crimson spots. */
  sequin: { backgroundColor: '#0b1020', showOcean: true, oceanColor: '#141c33', oceanOpacity: 1, dotsOn: 'land', dotSides: 32, dotRotation: 0, dotColor: '#6e5222', dotHighlight: '#ffe9a8', spotColor: '#ff3b5c' },
  /** No sphere: fine silver dots hang in space, orange spots. */
  glass: { backgroundColor: '#05070c', showOcean: false, oceanColor: '#05070c', oceanOpacity: 1, dotsOn: 'land', dotSides: 32, dotRotation: 0, dotColor: '#3e4658', dotHighlight: '#ffffff', spotColor: '#ff533d' },
  /** Phosphor green square pixels on black, white spots. */
  terminal: { backgroundColor: '#000000', showOcean: true, oceanColor: '#06120b', oceanOpacity: 1, dotsOn: 'land', dotSides: 4, dotRotation: 45, dotColor: '#22a55a', dotHighlight: '#bbf7d0', spotColor: '#ffffff' },
})
