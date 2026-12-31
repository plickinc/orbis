import type { LatLon } from '../types'

/** Where the dot field is drawn: on land, on the sea, all over, or nowhere (just the globe). */
export type DotPlacement = 'land' | 'ocean' | 'everywhere' | 'none'

/**
 * Every setting orbis has. Pass any of them to `createGlobe`, or change any of
 * them later with `globe.set()`, and the globe redraws only what changed.
 *
 * Out-of-range numbers are clamped and wrong types are ignored with a console
 * warning, so a bad value never breaks the render. `CONFIG_SCHEMA` lists the
 * limits.
 */
export interface GlobeConfig {
  // globe

  /**
   * Draw the sphere under the dots. Off, the dots float in space.
   * @default true
   */
  showOcean: boolean
  /**
   * Colour of the sphere, any CSS colour.
   * @default '#1a2744'
   */
  oceanColor: string
  /**
   * 0 is see-through (the far side's dots show), 1 is solid. Range 0 to 1.
   * @default 0.9
   */
  oceanOpacity: number
  /**
   * How much the ocean darkens toward its edge, for depth. The middle of the
   * globe is always exactly `oceanColor`; 0 is flat. Range 0 to 1.
   * @default 0.35
   */
  oceanShading: number
  /**
   * Fill behind the globe, any CSS colour. `null` leaves the canvas transparent,
   * so the page shows through.
   * @default null
   */
  backgroundColor: string | null

  // dots

  /**
   * Where dots go: on the continents, on the sea, all over, or nowhere.
   * @default 'land'
   */
  dotsOn: DotPlacement
  /**
   * Corners on every dot: 3 is a triangle, 4 a diamond, 6 a hexagon, 32 a circle.
   * Whole number, 3 to 64. Lit spots use the same shape.
   * @default 5
   */
  dotSides: number
  /**
   * Turns every dot, in degrees. A 4-sided dot at 45 is a square.
   * @default 0
   */
  dotRotation: number
  /**
   * Radius of a dot, in globe units (the globe's radius is 24).
   * @default 0.12
   */
  dotSize: number
  /**
   * Dots per degree of latitude and longitude. 1 is about one dot per degree.
   * Range 0.05 to 5; the dot count grows with the square of this.
   * @default 1
   */
  dotDensity: number
  /**
   * Colour of a dot at rest, any CSS colour.
   * @default '#1f3b80'
   */
  dotColor: string
  /**
   * The colour dots twinkle toward, any CSS colour.
   * @default '#4a71d3'
   */
  dotHighlight: string
  /**
   * How far toward `dotHighlight` dots twinkle: 0 never, 1 all the way.
   * @default 1
   */
  twinkleAmount: number
  /**
   * How fast dots twinkle. At 1 each dot pulses once every π (about 3.1) seconds; 0 freezes them.
   * @default 1.2
   */
  twinkleSpeed: number
  /**
   * How far a dot rises off the globe as it twinkles, in globe units (the
   * globe's radius is 24). 0 keeps dots on the surface. Range 0 to 3.
   * @default 0
   */
  twinkleLift: number
  /**
   * How much a dot swells as it twinkles: 1 doubles it at its brightest.
   * Range 0 to 2.
   * @default 0
   */
  twinkleGrow: number
  /**
   * How high every dot floats above the globe, in globe units. Range 0 to 4.
   * @default 0
   */
  dotLift: number
  /**
   * Gives each dot its own random height, up to this many globe units, for a
   * terrain look. Range 0 to 4.
   * @default 0
   */
  dotScatter: number
  /**
   * Opacity of the dots: 1 is solid, lower lets the ocean show through. Range 0 to 1.
   * @default 1
   */
  dotOpacity: number

  // spots

  /**
   * How many places are lit at once. 0 turns spots off. Whole number.
   * @default 6
   */
  litSpots: number
  /**
   * Colour of a lit spot, any CSS colour.
   * @default '#ff533d'
   */
  spotColor: string
  /**
   * Radius of a lit spot, in globe units. A little bigger than `dotSize`, so it
   * covers the dot beneath.
   * @default 0.16
   */
  spotSize: number
  /**
   * Seconds between one lit spot handing off to another place. At least 0.1.
   * @default 3.5
   */
  swapEvery: number
  /**
   * How far a lit spot stands out of the globe at rest, in globe units.
   * @default 0.15
   */
  spotLift: number
  /**
   * How far a lit spot stands out while hovered, in globe units.
   * @default 0.3
   */
  spotHoverLift: number
  /**
   * Seconds a spot takes to rise out of the globe. Sinking takes 80% of this.
   * @default 0.9
   */
  riseDuration: number

  // framing

  /**
   * 1 fits the globe inside its container; above 1 it grows past the edges.
   * Range 0.05 to 20.
   * @default 1
   */
  zoom: number
  /**
   * Slides the globe right, as a share of the container's width. 0.5 puts its
   * centre on the right edge. Range -1 to 1.
   * @default 0
   */
  offsetX: number
  /**
   * Slides the globe down, as a share of the container's height. 0.5 puts its
   * centre on the bottom edge. Range -1 to 1.
   * @default 0
   */
  offsetY: number
  /**
   * Face this place at the start, in degrees. `null` faces the middle of the spots.
   * @default null
   */
  centerOn: LatLon | null
  /**
   * Extra tilt toward the viewer at the start, in degrees. Range -90 to 90.
   * @default 0
   */
  tilt: number

  // motion

  /**
   * Spin, in degrees per second. Negative turns the other way; 0 holds still.
   * @default 4.2
   */
  spinSpeed: number
  /**
   * Let visitors drag to turn the globe.
   * @default true
   */
  draggable: boolean
  /**
   * How far up or down a drag may tip the globe, in degrees. Range 0 to 90.
   * @default 34
   */
  dragTiltLimit: number
  /**
   * How far dots push out while the globe is pressed, in globe units. 0 turns it off.
   * @default 1.2
   */
  pressDepth: number

  // interaction

  /**
   * Below this viewport width, in px, hover, tap-to-hover and drag are off. 0 lets phones turn the globe and tap spots; vertical swipes scroll the page either way.
   * @default 768
   */
  minInteractiveWidth: number
  /**
   * On-screen radius, in px, within which a spot counts as hovered.
   * @default 16
   */
  hitRadius: number
  /**
   * Milliseconds a hover survives the pointer leaving its spot, so it can reach a card.
   * @default 300
   */
  hoverGrace: number

  // running

  /**
   * Same seed, same globe every time: twinkle phases and which places light up.
   * `null` gives a fresh one on each load.
   * @default null
   */
  seed: number | null
  /**
   * Render on its own. Set false to draw frames yourself with `globe.step()`.
   * @default true
   */
  autoplay: boolean
  /**
   * Hold still (no spin, twinkle or hand-offs) when the visitor's system asks
   * for reduced motion. Only applies while `autoplay` is on.
   * @default true
   */
  respectReducedMotion: boolean
  /**
   * Upper limit on device pixel ratio. Lower is faster on big retina screens.
   * Range 0.25 to 4.
   * @default 2
   */
  maxPixelRatio: number
}

/** The value of every setting when none is given. Frozen; copy it to change it. */
export const DEFAULT_CONFIG: Readonly<GlobeConfig> = Object.freeze({
  showOcean: true,
  oceanColor: '#1a2744',
  oceanOpacity: 0.9,
  oceanShading: 0.35,
  backgroundColor: null,

  dotsOn: 'land',
  dotSides: 5,
  dotRotation: 0,
  dotSize: 0.12,
  dotDensity: 1,
  dotColor: '#1f3b80',
  dotHighlight: '#4a71d3',
  twinkleAmount: 1,
  twinkleSpeed: 1.2,
  twinkleLift: 0,
  twinkleGrow: 0,
  dotLift: 0,
  dotScatter: 0,
  dotOpacity: 1,

  litSpots: 6,
  spotColor: '#ff533d',
  spotSize: 0.16,
  swapEvery: 3.5,
  spotLift: 0.15,
  spotHoverLift: 0.3,
  riseDuration: 0.9,

  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  centerOn: null,
  tilt: 0,

  spinSpeed: 4.2,
  draggable: true,
  dragTiltLimit: 34,
  pressDepth: 1.2,

  minInteractiveWidth: 768,
  hitRadius: 16,
  hoverGrace: 300,

  seed: null,
  autoplay: true,
  respectReducedMotion: true,
  maxPixelRatio: 2,
})
