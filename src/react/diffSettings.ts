import { DEFAULT_CONFIG } from '../config/GlobeConfig'
import type { GlobeSettings } from '../types'

/**
 * The settings that differ between two renders, ready for `globe.set()`, or
 * `null` when nothing changed. Compared by identity, which is free; the globe
 * compares objects by value itself, so an inline `centerOn={{ ... }}` costs
 * nothing extra. A prop that was dropped goes back to its default, so the
 * globe always matches what is rendered.
 */
export function diffSettings<T>(from: GlobeSettings<T>, to: GlobeSettings<T>): GlobeSettings<T> | null {
  const patch: Record<string, unknown> = {}
  let changed = false
  for (const key of new Set([...Object.keys(from), ...Object.keys(to)]) as Set<keyof GlobeSettings<T>>) {
    const value = to[key]
    if (value === from[key]) continue
    patch[key] = value !== undefined ? value : key === 'spots' ? [] : DEFAULT_CONFIG[key]
    changed = true
  }
  return changed ? (patch as GlobeSettings<T>) : null
}
