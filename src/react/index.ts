'use client'

export { OrbisGlobe, type OrbisGlobeComponent, type OrbisGlobeProps } from './OrbisGlobe'
// Types only: a value re-exported from a 'use client' module reaches server components as a reference, not the value.
export type { DotPlacement, GlobeConfig } from '../config/GlobeConfig'
export type { Globe, GlobeEvents, GlobeSettings, GlobeSpot, LatLon, ScreenPoint } from '../types'
