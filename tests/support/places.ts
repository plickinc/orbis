import type { GlobeSpot } from '../../src/types'

const CITIES: [id: string, lat: number, lon: number][] = [
  ['austin', 30.27, -97.74],
  ['denver', 39.74, -104.99],
  ['chicago', 41.88, -87.63],
  ['new-york', 40.71, -74.01],
  ['seattle', 47.61, -122.33],
  ['mexico-city', 19.43, -99.13],
  ['sao-paulo', -23.55, -46.63],
  ['buenos-aires', -34.6, -58.38],
  ['london', 51.51, -0.13],
  ['paris', 48.86, 2.35],
  ['berlin', 52.52, 13.4],
  ['madrid', 40.42, -3.7],
  ['cairo', 30.04, 31.24],
  ['lagos', 6.52, 3.38],
  ['nairobi', -1.29, 36.82],
  ['cape-town', -33.92, 18.42],
  ['dubai', 25.2, 55.27],
  ['mumbai', 19.08, 72.88],
  ['singapore', 1.35, 103.82],
  ['shanghai', 31.23, 121.47],
  ['tokyo', 35.68, 139.69],
  ['sydney', -33.87, 151.21],
]

/** A fixed spread of world cities for tests and benchmarks. */
export const PLACES: readonly GlobeSpot[] = CITIES.map(([id, lat, lon]) => ({ id, lat, lon }))
