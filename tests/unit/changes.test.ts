import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { applyChanges, EVERY_CHANGE, resolveConfig, touches, type ConfigKey } from '../../src/config/changes'
import { DEFAULT_CONFIG, type GlobeConfig } from '../../src/config/GlobeConfig'
import { CONFIG_SCHEMA, type NumberSetting, type SettingSchema } from '../../src/config/SettingSchema'

let warn: MockInstance<typeof console.warn>
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  warn.mockRestore()
})

const schemaEntries = Object.entries(CONFIG_SCHEMA) as [ConfigKey, SettingSchema][]
const numberSettings = schemaEntries.filter((entry): entry is [ConfigKey, NumberSetting] => entry[1].kind === 'number')
const withMin = numberSettings.filter(([, s]) => s.min !== undefined)
const withMax = numberSettings.filter(([, s]) => s.max !== undefined)
const integers = numberSettings.filter(([, s]) => s.integer)
const keysOfKind = (kind: SettingSchema['kind']) => schemaEntries.filter(([, s]) => s.kind === kind).map(([key]) => key)

/** Applies one bad value to a fresh config and reports what happened. */
function tryValue(key: ConfigKey, value: unknown) {
  const config = resolveConfig({})
  const before = config[key]
  const changed = applyChanges(config, { [key]: value } as Partial<GlobeConfig>)
  return { changed, before, after: config[key] }
}

describe('resolveConfig', () => {
  it('with no options is the defaults, as a fresh writable copy', () => {
    const config = resolveConfig({})
    expect(config).toEqual(DEFAULT_CONFIG)
    expect(config).not.toBe(DEFAULT_CONFIG)
    expect(Object.isFrozen(config)).toBe(false)
    expect(warn).not.toHaveBeenCalled()
  })

  it('overrides only the settings given and leaves the defaults alone', () => {
    const config = resolveConfig({ dotSides: 6, dotColor: '#ffffff' })
    expect(config.dotSides).toBe(6)
    expect(config.dotColor).toBe('#ffffff')
    expect(config.dotSize).toBe(DEFAULT_CONFIG.dotSize)
    expect(DEFAULT_CONFIG.dotSides).not.toBe(6)
    expect(Object.isFrozen(DEFAULT_CONFIG)).toBe(true)
  })

  it('clamps and skips bad options the same way applyChanges does', () => {
    const config = resolveConfig({ dotDensity: 1000, dotColor: 42 as unknown as string })
    expect(config.dotDensity).toBe((CONFIG_SCHEMA.dotDensity as NumberSetting).max)
    expect(config.dotColor).toBe(DEFAULT_CONFIG.dotColor)
    expect(warn).toHaveBeenCalledOnce()
  })
})

describe('applyChanges clamping', () => {
  it.each(withMin)('%s below its minimum becomes the minimum', (key, setting) => {
    const { after } = tryValue(key, setting.min! - 1000)
    expect(after).toBe(setting.min)
    expect(warn).not.toHaveBeenCalled()
  })

  it.each(withMax)('%s above its maximum becomes the maximum', (key, setting) => {
    const { after } = tryValue(key, setting.max! + 1000)
    expect(after).toBe(setting.max)
    expect(warn).not.toHaveBeenCalled()
  })

  it.each(integers)('%s is rounded to a whole number', (key, setting) => {
    const inside = Math.max(setting.min ?? 0, 3) + 0.6
    const { after } = tryValue(key, inside)
    expect(after).toBe(Math.round(inside))
  })

  it('clamps before rounding, so an integer setting never leaves its range', () => {
    const { min, max } = CONFIG_SCHEMA.dotSides as NumberSetting
    expect(tryValue('dotSides', 2.4).after).toBe(min)
    expect(tryValue('dotSides', 1e6).after).toBe(max)
  })

  it('keeps a value inside the range exactly as given', () => {
    expect(tryValue('dotSize', 0.1234).after).toBe(0.1234)
    expect(tryValue('spinSpeed', -12.5).after).toBe(-12.5)
  })
})

describe('applyChanges rejects invalid values with a warning', () => {
  const badNumbers: unknown[] = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, '5', true, {}, []]
  it.each(numberSettings.map(([key]) => key))('%s keeps its value for non-finite or non-number input', (key) => {
    for (const bad of badNumbers) {
      const { changed, before, after } = tryValue(key, bad)
      expect(after).toBe(before)
      expect(changed.size).toBe(0)
    }
    expect(warn).toHaveBeenCalledTimes(badNumbers.length)
  })

  it.each(keysOfKind('color'))('%s keeps its value for a non-string or blank colour', (key) => {
    for (const bad of [5, '', '   ', true, {}]) expect(tryValue(key, bad).changed.size).toBe(0)
    expect(warn).toHaveBeenCalledTimes(5)
  })

  it.each(keysOfKind('boolean'))('%s accepts only true or false', (key) => {
    for (const bad of ['yes', 1, 0, 'false']) expect(tryValue(key, bad).changed.size).toBe(0)
    expect(warn).toHaveBeenCalledTimes(4)
  })

  it.each(keysOfKind('choice'))('%s accepts only its listed options', (key) => {
    expect(tryValue(key, 'mountains').changed.size).toBe(0)
    expect(tryValue(key, 3).changed.size).toBe(0)
    expect(warn).toHaveBeenCalledTimes(2)
    const { options } = CONFIG_SCHEMA[key] as { options: readonly string[] }
    for (const option of options) {
      const config = resolveConfig({})
      applyChanges(config, { [key]: option })
      expect(config[key]).toBe(option)
    }
  })

  it.each(keysOfKind('place'))('%s needs finite numeric lat and lon', (key) => {
    const bad = ['x', 7, { lat: '1', lon: 2 }, { lat: 1 }, { lat: Number.NaN, lon: 0 }, { lat: 0, lon: Number.POSITIVE_INFINITY }]
    for (const value of bad) expect(tryValue(key, value).changed.size).toBe(0)
    expect(warn).toHaveBeenCalledTimes(bad.length)
  })

  it('warns about an unknown key and changes nothing', () => {
    const config = resolveConfig({})
    const changed = applyChanges(config, { notASetting: 1 } as Partial<GlobeConfig>)
    expect(changed.size).toBe(0)
    expect(config).toEqual(DEFAULT_CONFIG)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('notASetting'))
  })

  it('applies the good keys of a patch even when another key is bad', () => {
    const config = resolveConfig({})
    const changed = applyChanges(config, { dotSides: 7, dotColor: 9 as unknown as string })
    expect([...changed]).toEqual(['dotSides'])
    expect(config.dotSides).toBe(7)
    expect(warn).toHaveBeenCalledOnce()
  })
})

describe('applyChanges null and undefined', () => {
  it('treats undefined as "leave as is", without a warning', () => {
    const config = resolveConfig({})
    expect(applyChanges(config, { dotSides: undefined, centerOn: undefined }).size).toBe(0)
    expect(warn).not.toHaveBeenCalled()
  })

  it('accepts null for nullable settings', () => {
    const config = resolveConfig({ backgroundColor: '#000', seed: 3, centerOn: { lat: 1, lon: 2 } })
    const changed = applyChanges(config, { backgroundColor: null, seed: null, centerOn: null })
    expect([...changed].sort()).toEqual(['backgroundColor', 'centerOn', 'seed'])
    expect(config.backgroundColor).toBeNull()
    expect(config.seed).toBeNull()
    expect(config.centerOn).toBeNull()
    expect(warn).not.toHaveBeenCalled()
  })

  it('rejects null for settings that are not nullable', () => {
    const nonNullable = schemaEntries.filter(([, s]) => s.kind !== 'place' && !('nullable' in s && s.nullable)).map(([key]) => key)
    for (const key of nonNullable) expect(tryValue(key, null).changed.size, key).toBe(0)
    expect(warn).toHaveBeenCalledTimes(nonNullable.length)
  })
})

describe('applyChanges change tracking', () => {
  it('returns only the keys whose value really changed', () => {
    const config = resolveConfig({})
    const changed = applyChanges(config, { dotSides: config.dotSides, dotSize: config.dotSize + 0.01 })
    expect([...changed]).toEqual(['dotSize'])
  })

  it('returns nothing when a clamped value lands on the current value', () => {
    const config = resolveConfig({ dotDensity: 5 })
    expect(applyChanges(config, { dotDensity: 50 }).size).toBe(0)
  })

  it('compares places by their fields, not by identity', () => {
    const config = resolveConfig({ centerOn: { lat: 10, lon: 20 } })
    expect(applyChanges(config, { centerOn: { lat: 10, lon: 20 } }).size).toBe(0)
    expect([...applyChanges(config, { centerOn: { lat: 10, lon: 21 } })]).toEqual(['centerOn'])
  })

  it('stores a copy of a place, with latitude clamped', () => {
    const place = { lat: 120, lon: 400 }
    const config = resolveConfig({ centerOn: place })
    expect(config.centerOn).toEqual({ lat: 90, lon: 400 })
    place.lat = 0
    expect(config.centerOn?.lat).toBe(90)
  })

  it('touches reports whether any of the keys changed', () => {
    const changes = new Set<ConfigKey>(['dotColor', 'zoom'])
    expect(touches(changes, 'zoom')).toBe(true)
    expect(touches(changes, 'dotSides', 'dotColor')).toBe(true)
    expect(touches(changes, 'dotSides', 'seed')).toBe(false)
    expect(touches(changes)).toBe(false)
  })

  it('EVERY_CHANGE holds every setting', () => {
    expect([...EVERY_CHANGE].sort()).toEqual(Object.keys(DEFAULT_CONFIG).sort())
  })
})
