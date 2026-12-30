/** Where land dots are drawn. */
export type DotPlacement = 'land' | 'ocean' | 'everywhere' | 'none'

/**
 * Every setting orbis has. Pass any of them to `createGlobe`, or change any of
 * them later with `globe.set()`, and the globe redraws only what changed.
 */
export interface GlobeConfig {
  // ---- globe ----------------------------------------------------------------
  /** Draw the sphere under the dots. Off, the dots float in space. */
  showOcean: boolean
  oceanColor: string
  /** 0 is see-through (the far side's dots show), 1 is solid. */
  oceanOpacity: number
  /** Fill behind the globe. `null` leaves the canvas transparent. */
  backgroundColor: string | null

  // ---- dots -----------------------------------------------------------------
  /** Where dots go: on the continents, on the sea, all over, or nowhere (just a globe). */
  dotsOn: DotPlacement
  /** Corners on every dot: 3 is a triangle, 4 a diamond, 6 a hexagon, 32 a circle. */
  dotSides: number
  /** Turns every dot, in degrees. A 4-sided dot at 45 is a square. */
  dotRotation: number
  /** Radius of a dot, in globe units (the globe's radius is 24). */
  dotSize: number
  /** Dots per degree of latitude and longitude. 1 is about one dot per degree. */
  dotDensity: number
  dotColor: string
  /** Dots twinkle toward this colour. */
  dotHighlight: string
  /** How far toward `dotHighlight` they twinkle: 0 never, 1 all the way. */
  twinkleAmount: number
  /** How fast they twinkle. */
  twinkleSpeed: number
  /** 1 is solid. Lower lets the ocean show through. */
  dotOpacity: number

  // ---- spots ------------------------------------------------------------------
  /** How many places are lit at once. 0 turns spots off. */
  litSpots: number
  spotColor: string
  /** Radius of a lit spot. A little bigger than `dotSize`, so it covers the dot beneath. */
  spotSize: number
  /** Seconds between one lit spot handing off to another place. */
  swapEvery: number
  /** How far a lit spot stands out of the globe at rest, and while hovered. */
  spotLift: number
  spotHoverLift: number
  /** Seconds a spot takes to rise out of the globe. */
  riseDuration: number

  // ---- framing ----------------------------------------------------------------
  /** 1 fits the globe inside its container; above 1 it grows past the edges. */
  zoom: number
  /** Slide the globe sideways, as a share of the container's width (-0.5 to 0.5). */
  offsetX: number
  /** Slide the globe down, as a share of the container's height (-0.5 to 0.5). */
  offsetY: number
  /** Face this place at the start. `null` faces the middle of the spots. */
  centerOn: { lat: number; lon: number } | null
  /** Extra tilt toward the viewer at the start, in degrees. */
  tilt: number

  // ---- motion -----------------------------------------------------------------
  /** Spin in degrees per second. Negative turns the other way; 0 holds still. */
  spinSpeed: number
  /** Let visitors drag to turn the globe. */
  draggable: boolean
  /** How far up or down a drag may tip the globe, in degrees. */
  dragTiltLimit: number
  /** How far dots push out while the globe is pressed. 0 turns it off. */
  pressDepth: number

  // ---- interaction ------------------------------------------------------------
  /** Below this viewport width, hover and drag are off so the page scrolls freely. */
  minInteractiveWidth: number
  /** On-screen radius, in px, within which a spot counts as hovered. */
  hitRadius: number
  /** Milliseconds a hover survives the pointer leaving its spot, so it can reach a card. */
  hoverGrace: number

  // ---- running ----------------------------------------------------------------
  /** Same seed, same globe every time. Unset gives a fresh one on each load. */
  seed: number | null
  /** Render on its own. Set false to draw frames yourself with `globe.step()`. */
  autoplay: boolean
  /** Upper limit on device pixel ratio. Lower is faster on big retina screens. */
  maxPixelRatio: number
}

export const DEFAULT_CONFIG: Readonly<GlobeConfig> = {
  showOcean: true,
  oceanColor: '#1a2744',
  oceanOpacity: 0.9,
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
  maxPixelRatio: 2,
}
