import { DEFAULT_CONFIG, type GlobeConfig } from './GlobeConfig'

export type ConfigKey = keyof GlobeConfig
/** The settings that changed in one `set()` call. */
export type Changes = ReadonlySet<ConfigKey>

const KEYS = Object.keys(DEFAULT_CONFIG) as ConfigKey[]

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

/** The defaults, overridden by whichever settings `options` carries. */
export function resolveConfig(options: Partial<GlobeConfig>): GlobeConfig {
  const config = { ...DEFAULT_CONFIG }
  applyChanges(config, options)
  return config
}

/** Writes `patch` into `config` and returns the keys whose value actually changed. */
export function applyChanges(config: GlobeConfig, patch: Partial<GlobeConfig>): Changes {
  const changed = new Set<ConfigKey>()
  for (const key of KEYS) {
    if (!(key in patch) || patch[key] === undefined || same(patch[key], config[key])) continue
    ;(config as Record<ConfigKey, unknown>)[key] = patch[key]
    changed.add(key)
  }
  return changed
}

/** Whether any of `keys` is among the changes. */
export function touches(changes: Changes, ...keys: ConfigKey[]): boolean {
  return keys.some((k) => changes.has(k))
}
