export { createGlobe } from './createGlobe'
export { DEFAULT_CONFIG, type DotPlacement, type GlobeConfig } from './config/GlobeConfig'
export { PRESETS, type PresetName } from './config/presets'
export { THEMES, type ThemeName } from './config/themes'
export {
  CONFIG_SCHEMA,
  type BooleanSetting,
  type ChoiceSetting,
  type ColorSetting,
  type NumberSetting,
  type PlaceSetting,
  type SettingGroup,
  type SettingSchema,
} from './config/SettingSchema'
export type { ConfigKey } from './config/changes'
export { isLand } from './geo/isLand'
export { latLonToVector, snapToDot } from './geo/coordinates'
export type { Globe, GlobeEvents, GlobeOptions, GlobeSettings, GlobeSpot, LatLon, ScreenPoint } from './types'
