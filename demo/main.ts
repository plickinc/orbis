import { createGlobe } from '../src'
import { places, type City } from './places'

const canvas = document.querySelector<HTMLCanvasElement>('#globe')!
const card = document.querySelector<HTMLDivElement>('#card')!

createGlobe<City>(canvas, {
  spots: places,
  litSpots: 10,
  onSpotHover(spot, at) {
    card.hidden = !spot || !at
    if (!spot?.data || !at) return
    card.textContent = spot.data.name
    card.style.left = `${at.x - 110}px`
    card.style.top = `${at.y - card.offsetHeight - 14}px`
  },
  onSpotClick(spot) {
    console.log('clicked', spot)
  },
})
