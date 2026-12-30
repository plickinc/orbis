import { createGlobe } from '../src'
import { places, type Find } from './places'

const canvas = document.querySelector<HTMLCanvasElement>('#globe')!
const card = document.querySelector<HTMLDivElement>('#card')!

createGlobe<Find>(canvas, {
  spots: places,
  litSpots: 10,
  onSpotHover(spot, at) {
    card.hidden = !spot || !at
    if (!spot?.data || !at) return
    card.innerHTML = `<strong>${spot.data.title}</strong><span>${spot.data.city} · ${spot.data.price}</span>`
    card.style.left = `${at.x - 110}px`
    card.style.top = `${at.y - card.offsetHeight - 14}px`
  },
  onSpotClick(spot) {
    console.log('clicked', spot)
  },
})
