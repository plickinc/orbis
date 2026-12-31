import { createGlobe } from '../../../src/index'
import type { Globe, GlobeOptions } from '../../../src/types'
import { PLACES } from '../../support/places'

/** Milliseconds, summarised. */
export interface Timing {
  readonly median: number
  readonly p95: number
  readonly mean: number
}

/** How long something took in JS alone, and until the GPU had drawn it. */
export interface Cost {
  readonly js: Timing
  readonly drawn: Timing
}

/** JS heap sizes in bytes, around a run of frames. */
export interface HeapGrowth {
  /** Growth during the frames, before any forced GC: roughly what they allocated. */
  readonly grown: number
  /** Growth that survives a full GC: what they leaked. */
  readonly retained: number
  readonly frames: number
}

/** What the page offers the Playwright side, as `window.orbisBench`. */
export interface BenchPage {
  /** Creates a fresh globe (destroying the last) and returns ms to create it and draw its first frame. */
  create(options?: GlobeOptions): number
  /**
   * Times `count` calls to `step(dt)`. Each frame waits for the GPU outside the
   * JS timing, so a slow GPU never builds up a backlog that a later reading pays for.
   */
  frames(count: number, dt: number): Cost
  /** Times `reps` calls to `set()`, alternating `a` and `b`, the same way. */
  setCost(a: GlobeOptions, b: GlobeOptions, reps: number): Cost
  /** Heap growth across `count` frames, after a warm-up. Needs --js-flags=--expose-gc and --enable-precise-memory-info. */
  heap(count: number): HeapGrowth
  /** Every console.warn since the page loaded. */
  readonly warnings: string[]
  /** WebGL buffers, textures, programs and vertex arrays made and not yet deleted, by kind. */
  gpuObjects(): Record<string, number>
  destroy(): void
}

declare global {
  interface Window {
    orbisBench: BenchPage
    gc?: () => void
  }
  interface Performance {
    memory?: { usedJSHeapSize: number }
  }
}

const canvas = document.querySelector('canvas')!
let globe: Globe | null = null
const pixel = new Uint8Array(4)
let gl: WebGL2RenderingContext | null = null

const warnings: string[] = []
const warn = console.warn.bind(console)
console.warn = (...args: unknown[]) => {
  warnings.push(args.map(String).join(' '))
  warn(...args)
}

// Counts WebGL objects as three.js makes and deletes them, so a globe that
// forgets to free its geometry shows up even though the JS heap does not see it.
const gpuObjects: Record<string, number> = {}
for (const kind of ['Buffer', 'Texture', 'Program', 'VertexArray'] as const) {
  const proto = WebGL2RenderingContext.prototype as unknown as Record<string, (...args: unknown[]) => unknown>
  const create = proto[`create${kind}`]
  const remove = proto[`delete${kind}`]
  gpuObjects[kind] = 0
  proto[`create${kind}`] = function (this: WebGL2RenderingContext, ...args: unknown[]) {
    const made = create.apply(this, args)
    if (made) gpuObjects[kind]++
    return made
  }
  proto[`delete${kind}`] = function (this: WebGL2RenderingContext, ...args: unknown[]) {
    if (args[0]) gpuObjects[kind]--
    return remove.apply(this, args)
  }
}

/** Blocks until the GPU has finished the frame: reading a pixel back cannot happen before it. */
function sync(): void {
  // Asked for only after the first globe has made the context, so three.js chooses its settings.
  gl ??= canvas.getContext('webgl2')
  gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
}

function summarise(times: Float64Array): Timing {
  const sorted = Array.from(times).sort((a, b) => a - b)
  const mean = sorted.reduce((sum, t) => sum + t, 0) / sorted.length
  return { median: sorted[Math.floor(sorted.length / 2)], p95: sorted[Math.floor(sorted.length * 0.95)], mean }
}

/** Runs `work(i)` `count` times, timing it alone and with the GPU sync after it. */
function time(count: number, work: (i: number) => void): Cost {
  const js = new Float64Array(count)
  const drawn = new Float64Array(count)
  for (let i = 0; i < count; i++) {
    const start = performance.now()
    work(i)
    const done = performance.now()
    sync()
    js[i] = done - start
    drawn[i] = performance.now() - start
  }
  return { js: summarise(js), drawn: summarise(drawn) }
}

function current(): Globe {
  if (!globe) throw new Error('call create() first')
  return globe
}

function collect(): number {
  window.gc?.()
  window.gc?.()
  return performance.memory?.usedJSHeapSize ?? Number.NaN
}

window.orbisBench = {
  warnings,
  gpuObjects: () => ({ ...gpuObjects }),
  create(options = {}) {
    globe?.destroy()
    const start = performance.now()
    globe = createGlobe(canvas, { spots: PLACES, seed: 7, autoplay: false, ...options })
    globe.step(0)
    sync()
    return performance.now() - start
  },
  frames(count, dt) {
    const g = current()
    return time(count, () => g.step(dt))
  },
  setCost(a, b, reps) {
    const g = current()
    return time(reps, (i) => g.set(i % 2 ? b : a))
  },
  heap(count) {
    const g = current()
    // Warm up first: shader compiles and JIT tiers allocate once, not per frame.
    for (let i = 0; i < 300; i++) {
      g.step(1 / 60)
      sync()
    }
    const start = collect()
    for (let i = 0; i < count; i++) {
      g.step(1 / 60)
      sync()
    }
    const end = performance.memory?.usedJSHeapSize ?? Number.NaN
    const settled = collect()
    return { grown: end - start, retained: settled - start, frames: count }
  },
  destroy() {
    globe?.destroy()
    globe = null
  },
}
