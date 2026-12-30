import type { GlobeSpot } from '../src'

export interface Find {
  title: string
  city: string
  price: string
}

const raw: [string, number, number, string, string][] = [
  ['Austin, TX', 30.27, -97.74, 'Mid-century walnut credenza', '$240'],
  ['Dallas, TX', 32.78, -96.8, 'Cast iron skillet set', '$35'],
  ['Denver, CO', 39.74, -104.99, 'Vintage ski poster', '$60'],
  ['Chicago, IL', 41.88, -87.63, 'Record collection, 200 LPs', '$180'],
  ['Brooklyn, NY', 40.68, -73.94, 'Bentwood rocking chair', '$95'],
  ['Atlanta, GA', 33.75, -84.39, 'Hand-quilted bedspread', '$70'],
  ['Seattle, WA', 47.61, -122.33, 'Brass telescope', '$150'],
  ['Los Angeles, CA', 34.05, -118.24, 'Rattan peacock chair', '$210'],
  ['Mexico City', 19.43, -99.13, 'Talavera planters', '$40'],
  ['Toronto', 43.65, -79.38, 'Teak dining set', '$420'],
  ['São Paulo', -23.55, -46.63, 'Film camera kit', '$130'],
  ['Buenos Aires', -34.6, -58.38, 'Leather armchair', '$260'],
  ['London', 51.51, -0.13, 'Victorian writing desk', '£300'],
  ['Paris', 48.86, 2.35, 'Art deco mirror', '€180'],
  ['Berlin', 52.52, 13.4, 'Bauhaus table lamp', '€90'],
  ['Stockholm', 59.33, 18.07, 'Danish teak sideboard', 'kr 3,200'],
  ['Madrid', 40.42, -3.7, 'Ceramic tile set', '€45'],
  ['Rome', 41.9, 12.5, 'Espresso machine, 1970s', '€120'],
  ['Cairo', 30.04, 31.24, 'Brass lanterns', '$55'],
  ['Lagos', 6.52, 3.38, 'Carved stools', '$80'],
  ['Nairobi', -1.29, 36.82, 'Kikoy textile bundle', '$30'],
  ['Cape Town', -33.92, 18.42, 'Yellowwood chest', '$340'],
  ['Istanbul', 41.01, 28.98, 'Kilim rug', '$190'],
  ['Dubai', 25.2, 55.27, 'Antique coffee dallah', '$75'],
  ['Mumbai', 19.08, 72.88, 'Brass thali set', '$25'],
  ['Bangkok', 13.76, 100.5, 'Teak spirit house', '$110'],
  ['Singapore', 1.35, 103.82, 'Peranakan tiffin', '$65'],
  ['Hong Kong', 22.32, 114.17, 'Rosewood cabinet', '$480'],
  ['Shanghai', 31.23, 121.47, 'Porcelain tea set', '$85'],
  ['Seoul', 37.57, 126.98, 'Celadon vase', '$140'],
  ['Tokyo', 35.68, 139.69, 'Mingei pottery lot', '$100'],
  ['Sydney', -33.87, 151.21, 'Surfboard, 1980s', '$220'],
  ['Melbourne', -37.81, 144.96, 'Bentwood hat stand', '$60'],
  ['Auckland', -36.85, 174.76, 'Kauri side table', '$170'],
  ['Honolulu', 21.31, -157.86, 'Aloha shirt collection', '$90'],
  ['Anchorage', 61.22, -149.9, 'Snowshoes, pair', '$50'],
]

export const places: GlobeSpot<Find>[] = raw.map(([city, lat, lon, title, price], i) => ({
  id: String(i),
  lat,
  lon,
  data: { title, city, price },
}))
