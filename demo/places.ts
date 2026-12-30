import type { GlobeSpot } from '../src'

/** Sample places for the demo and the banner: a spread of world cities. */
export interface City {
  name: string
}

const CITIES: [name: string, lat: number, lon: number][] = [
  ['Austin, TX', 30.27, -97.74],
  ['Dallas, TX', 32.78, -96.8],
  ['Denver, CO', 39.74, -104.99],
  ['Chicago, IL', 41.88, -87.63],
  ['Brooklyn, NY', 40.68, -73.94],
  ['Atlanta, GA', 33.75, -84.39],
  ['Seattle, WA', 47.61, -122.33],
  ['Los Angeles, CA', 34.05, -118.24],
  ['Mexico City', 19.43, -99.13],
  ['Toronto', 43.65, -79.38],
  ['São Paulo', -23.55, -46.63],
  ['Buenos Aires', -34.6, -58.38],
  ['London', 51.51, -0.13],
  ['Paris', 48.86, 2.35],
  ['Berlin', 52.52, 13.4],
  ['Stockholm', 59.33, 18.07],
  ['Madrid', 40.42, -3.7],
  ['Rome', 41.9, 12.5],
  ['Cairo', 30.04, 31.24],
  ['Lagos', 6.52, 3.38],
  ['Nairobi', -1.29, 36.82],
  ['Cape Town', -33.92, 18.42],
  ['Istanbul', 41.01, 28.98],
  ['Dubai', 25.2, 55.27],
  ['Mumbai', 19.08, 72.88],
  ['Bangkok', 13.76, 100.5],
  ['Singapore', 1.35, 103.82],
  ['Hong Kong', 22.32, 114.17],
  ['Shanghai', 31.23, 121.47],
  ['Seoul', 37.57, 126.98],
  ['Tokyo', 35.68, 139.69],
  ['Sydney', -33.87, 151.21],
  ['Melbourne', -37.81, 144.96],
  ['Auckland', -36.85, 174.76],
  ['Honolulu', 21.31, -157.86],
  ['Anchorage', 61.22, -149.9],
]

export const places: GlobeSpot<City>[] = CITIES.map(([name, lat, lon]) => ({
  id: name,
  lat,
  lon,
  data: { name },
}))
