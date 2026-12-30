import { DEFAULT_CONFIG, type GlobeConfig } from './GlobeConfig'
import { CONFIG_SCHEMA, type SettingSchema } from './SettingSchema'

/** The name of one setting. */
export type ConfigKey = keyof GlobeConfig
/** The settings that changed in one `set()` call. */
export type Changes = ReadonlySet<ConfigKey>

/** Every setting, as a change: what layers `apply` once on creation. */
export const EVERY_CHANGE: Changes = new Set(Object.keys(DEFAULT_CONFIG) as ConfigKey[])

/** Marks a value that cannot be fixed, so the setting keeps its current value. */
const INVALID = Symbol('invalid')

const isConfigKey = (key: string): key is ConfigKey => Object.prototype.hasOwnProperty.call(CONFIG_SCHEMA, key)

/** The defaults, overridden by whichever settings `options` carries. */
export function resolveConfig(options: Partial<GlobeConfig>): GlobeConfig {
  const config = { ...DEFAULT_CONFIG }
  applyChanges(config, options)
  return config
}

/**
 * Writes `patch` into `config` and returns the keys whose value actually
 * changed. Numbers are clamped to their limits; a value of the wrong type, or
 * an unknown key, is skipped with a warning, so bad input never reaches the
 * renderer. `undefined` means "leave as is".
 */
export function applyChanges(config: GlobeConfig, patch: Partial<GlobeConfig>): Changes {
  const changed = new Set<ConfigKey>()
  for (const [key, raw] of Object.entries(patch)) {
    if (raw === undefined) continue
    if (!isConfigKey(key)) {
      console.warn(`orbis: "${key}" is not a setting, so it was ignored.`)
      continue
    }
    const value = sanitize(CONFIG_SCHEMA[key], raw)
    if (value === INVALID) {
      console.warn(`orbis: ${key} cannot be ${describe(raw)}, so it was ignored.`)
      continue
    }
    if (isSame(value, config[key])) continue
    ;(config as Record<ConfigKey, unknown>)[key] = value
    changed.add(key)
  }
  return changed
}

/** Whether any of `keys` is among the changes. */
export function touches(changes: Changes, ...keys: ConfigKey[]): boolean {
  return keys.some((k) => changes.has(k))
}

/** `value` made valid for `schema`, or `INVALID` when it cannot be. */
function sanitize(schema: SettingSchema, value: unknown): unknown {
  if (value === null) return schema.kind === 'place' || ('nullable' in schema && schema.nullable) ? null : INVALID
  switch (schema.kind) {
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return INVALID
      const n = clamp(value, schema.min ?? -Infinity, schema.max ?? Infinity)
      return schema.integer ? Math.round(n) : n
    }
    case 'color':
      return typeof value === 'string' && value.trim() !== '' ? value : INVALID
    case 'boolean':
      return typeof value === 'boolean' ? value : INVALID
    case 'choice':
      return typeof value === 'string' && schema.options.includes(value) ? value : INVALID
    case 'place': {
      const { lat, lon } = (typeof value === 'object' ? value : {}) as { lat?: unknown; lon?: unknown }
      if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) return INVALID
      // A fresh object, so the caller mutating theirs later changes nothing behind our back.
      return { lat: clamp(lat, -90, 90), lon }
    }
  }
}

/** A value as it reads in code, for warnings: NaN stays NaN, strings keep quotes. */
function describe(value: unknown): string {
  return typeof value === 'string' || (typeof value === 'object' && value !== null) ? JSON.stringify(value) : String(value)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Equal values, or plain objects (like `centerOn`) with equal fields. */
function isSame(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  const keys = Object.keys(left)
  return keys.length === Object.keys(right).length && keys.every((k) => left[k] === right[k])
}
