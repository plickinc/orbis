import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { resolveConfig, type ConfigKey } from '../../src/config/changes'
import { DEFAULT_CONFIG, type GlobeConfig } from '../../src/config/GlobeConfig'
import { PRESETS } from '../../src/config/presets'
import { CONFIG_SCHEMA, type SettingSchema } from '../../src/config/SettingSchema'

let warn: MockInstance<typeof console.warn>
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  warn.mockRestore()
})

const schemaEntries = Object.entries(CONFIG_SCHEMA) as [ConfigKey, SettingSchema][]

describe('CONFIG_SCHEMA', () => {
  it('has an entry for every setting in DEFAULT_CONFIG', () => {
    const missing = Object.keys(DEFAULT_CONFIG).filter((key) => !(key in CONFIG_SCHEMA))
    expect(missing).toEqual([])
  })

  it('has no entry that DEFAULT_CONFIG lacks', () => {
    const extra = Object.keys(CONFIG_SCHEMA).filter((key) => !(key in DEFAULT_CONFIG))
    expect(extra).toEqual([])
  })

  it('is frozen', () => {
    expect(Object.isFrozen(CONFIG_SCHEMA)).toBe(true)
  })

  it.each(schemaEntries)('the default for %s is valid for its schema', (key, setting) => {
    const value: unknown = DEFAULT_CONFIG[key]
    if (value === null) {
      expect(setting.kind === 'place' || ('nullable' in setting && setting.nullable)).toBe(true)
      return
    }
    switch (setting.kind) {
      case 'number':
        expect(typeof value).toBe('number')
        expect(value as number).toBeGreaterThanOrEqual(setting.min ?? -Infinity)
        expect(value as number).toBeLessThanOrEqual(setting.max ?? Infinity)
        if (setting.integer) expect(Number.isInteger(value)).toBe(true)
        break
      case 'color':
        expect(typeof value).toBe('string')
        break
      case 'boolean':
        expect(typeof value).toBe('boolean')
        break
      case 'choice':
        expect(setting.options).toContain(value)
        break
      case 'place':
        expect(value).toMatchObject({ lat: expect.any(Number), lon: expect.any(Number) })
        break
    }
  })

  it('accepts every default unchanged and without a warning', () => {
    expect(resolveConfig({ ...DEFAULT_CONFIG })).toEqual(DEFAULT_CONFIG)
    expect(warn).not.toHaveBeenCalled()
  })

  const numberEntries = schemaEntries.filter(([, s]) => s.kind === 'number')
  it.each(numberEntries)('the slider for %s is a sensible range inside the limits', (key, setting) => {
    if (setting.kind !== 'number') return
    const [low, high, step] = setting.slider
    expect(low).toBeLessThan(high)
    expect(step).toBeGreaterThan(0)
    expect(step).toBeLessThanOrEqual(high - low)
    expect(low).toBeGreaterThanOrEqual(setting.min ?? -Infinity)
    expect(high).toBeLessThanOrEqual(setting.max ?? Infinity)
    const value = DEFAULT_CONFIG[key]
    // A panel should be able to show the default on its slider.
    if (typeof value === 'number') {
      expect(value).toBeGreaterThanOrEqual(low)
      expect(value).toBeLessThanOrEqual(high)
    }
  })
})

describe('PRESETS', () => {
  it.each(Object.entries(PRESETS))('%s holds only valid, unclamped settings', (_name, preset) => {
    const config = resolveConfig(preset as Partial<GlobeConfig>)
    for (const [key, value] of Object.entries(preset)) expect(config[key as ConfigKey], key).toEqual(value)
    expect(warn).not.toHaveBeenCalled()
  })
})
