// The README banner. Drawn frame by frame through window.renderAt(t), so the
// capture is exact and loops without a seam: in LOOP seconds the globe turns
// once and the twinkle repeats a whole number of times.
import { createGlobe } from '../src'
import { places } from '../demo/places'

const LOOP = 12
/** Seconds run before frame 0, so every spot has already risen. */
const PRE_ROLL = 5

const globe = createGlobe(document.querySelector<HTMLCanvasElement>('#globe')!, {
  spots: places,
  seed: 7,
  autoplay: false,
  zoom: 1.12,
  offsetY: 0.13,
  litSpots: 14,
  // No hand-offs inside the loop, so the last frame matches the first.
  swapEvery: 1e6,
  spinSpeed: 360 / LOOP,
  twinkleSpeed: (4 * Math.PI) / LOOP,
  spotSize: 0.34,
  dotSize: 0.13,
})
globe.step(PRE_ROLL)

let now = 0
declare global {
  interface Window {
    renderAt: (t: number) => void
  }
}
window.renderAt = (t: number) => {
  globe.step(Math.max(0, t - now))
  now = t
}
window.renderAt(0)
