import { chromium, type Browser, type CDPSession, type Page } from 'playwright'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { GlobeOptions } from '../../src/types'
import type { BenchPage, Cost, HeapGrowth, Timing } from './page/main'

/**
 * Which ANGLE backend draws. SwiftShader draws on the CPU and runs anywhere
 * (CI included) but is about 300x slower at drawing the dot field, so it gets
 * fewer frames and looser budgets. A real GPU is used by default on macOS.
 * Override with ORBIS_GL=swiftshader | metal | gl | vulkan | d3d11.
 */
const BACKEND = process.env.ORBIS_GL ?? (process.platform === 'darwin' ? 'metal' : 'swiftshader')
const SOFTWARE = BACKEND === 'swiftshader'

const PROFILE = SOFTWARE
  ? { frames: 30, denseFrames: 3, heapFrames: 600, setReps: 8, globes: 20, jsBudget: 2, frameBudget: [1500, 8000, 25000], setBudget: [1500, 4000] }
  : { frames: 600, denseFrames: 600, heapFrames: 3000, setReps: 40, globes: 100, jsBudget: 0.5, frameBudget: [4, 6, 10], setBudget: [4, 20] }
/** JS work per frame does not depend on the dot count (one draw call), so memory runs use a light field on SwiftShader. */
const HEAP_OPTIONS: GlobeOptions = SOFTWARE ? { dotDensity: 0.25 } : {}

const BROWSER_ARGS = [
  '--use-gl=angle',
  `--use-angle=${BACKEND}`,
  '--enable-unsafe-swiftshader',
  '--enable-precise-memory-info',
  // gc() for clean heap readings, and a young generation big enough that the
  // garbage from a few thousand frames is still on the heap when it is read.
  '--js-flags=--expose-gc --min-semi-space-size=64 --max-semi-space-size=64',
]

let server: ViteDevServer
let browser: Browser
let page: Page
let renderer = ''
const rows: [section: string, label: string, value: string][] = []

/** Calls a method of the page's `window.orbisBench`, or reads a property. */
function call<K extends keyof BenchPage>(name: K, ...args: BenchPage[K] extends (...a: infer A) => unknown ? A : []) {
  type Result = BenchPage[K] extends (...a: never[]) => infer R ? R : BenchPage[K]
  return page.evaluate(
    ([method, params]) => {
      const member: unknown = window.orbisBench[method]
      return typeof member === 'function' ? member(...params) : member
    },
    [name, args] as [K, unknown[]],
  ) as Promise<Result>
}

const ms = (value: number) => `${value.toFixed(3)} ms`.padStart(10)
const timing = (t: Timing) => `${ms(t.median)} median   ${ms(t.p95)} p95`
const kib = (bytes: number) => `${(bytes / 1024).toFixed(1)} KiB`
const perFrame = (bytes: number, frames: number) => `${(bytes / frames).toFixed(0)} B per frame`

/** Who allocated, by the script the allocating function lives in. */
type Owner = 'orbis' | 'three.js' | 'test page' | 'browser'
function ownerOf(url: string): Owner {
  if (url.includes('/src/')) return 'orbis'
  if (url.includes('/node_modules/')) return 'three.js'
  if (url.includes('/tests/')) return 'test page'
  return 'browser'
}

interface SamplingNode {
  id: number
  callFrame: { url: string; functionName: string; lineNumber: number }
  selfSize: number
  children: SamplingNode[]
}

interface Allocations {
  readonly byOwner: Record<Owner, number>
  /** Bytes per allocating function in orbis's own code, as `name file:line`. */
  readonly inOrbis: Map<string, number>
  /** Bytes orbis's own code allocated, by the size of each allocation. */
  readonly orbisBySize: Map<number, number>
}

/**
 * A sample every 4 bytes on average catches nearly every allocation at its
 * true size, so this is a census rather than an estimate. Slower, but only
 * for the one run it profiles.
 */
const SAMPLING_INTERVAL = 4

/** Bytes allocated while `run` runs, garbage included, split by who allocated them (V8's sampling heap profiler). */
async function allocationsDuring(cdp: CDPSession, run: () => Promise<unknown>): Promise<Allocations> {
  await cdp.send('HeapProfiler.enable')
  await cdp.send('HeapProfiler.startSampling', {
    samplingInterval: SAMPLING_INTERVAL,
    includeObjectsCollectedByMajorGC: true,
    includeObjectsCollectedByMinorGC: true,
  })
  await run()
  const { profile } = await cdp.send('HeapProfiler.stopSampling')
  const byOwner: Record<Owner, number> = { orbis: 0, 'three.js': 0, 'test page': 0, browser: 0 }
  const inOrbis = new Map<string, number>()
  const orbisNodes = new Set<number>()
  const walk = (node: SamplingNode) => {
    const { url, functionName, lineNumber } = node.callFrame
    const owner = ownerOf(url)
    byOwner[owner] += node.selfSize
    if (owner === 'orbis') orbisNodes.add(node.id)
    if (owner === 'orbis' && node.selfSize) {
      const site = `${functionName || '(anonymous)'} ${url.slice(url.indexOf('/src/') + 1).split('?')[0]}:${lineNumber + 1}`
      inOrbis.set(site, (inOrbis.get(site) ?? 0) + node.selfSize)
    }
    node.children.forEach(walk)
  }
  walk(profile.head as SamplingNode)
  const orbisBySize = new Map<number, number>()
  for (const { nodeId, size } of profile.samples) {
    if (orbisNodes.has(nodeId)) orbisBySize.set(size, (orbisBySize.get(size) ?? 0) + size)
  }
  return { byOwner, inOrbis, orbisBySize }
}

beforeAll(async () => {
  // Cross-origin isolation turns performance.now() from 100 µs steps into 5 µs steps.
  const headers = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }
  server = await createServer({ configFile: false, root: process.cwd(), logLevel: 'error', server: { port: 0, headers } })
  await server.listen()
  browser = await chromium.launch({ args: BROWSER_ARGS })
  page = await browser.newPage({ viewport: { width: 1000, height: 600 }, deviceScaleFactor: 1 })
  await page.goto(`${server.resolvedUrls!.local[0]}tests/browser/page/index.html`)
  await page.waitForFunction(() => typeof window.orbisBench === 'object')
  renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return gl ? (info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'WebGL 2') : ''
  })
  expect(renderer, `headless Chromium has no WebGL 2 with --use-angle=${BACKEND}`).not.toBe('')
  expect(await page.evaluate(() => crossOriginIsolated), 'fine-grained timers need cross-origin isolation').toBe(true)
})

afterAll(async () => {
  await browser?.close()
  await server?.close()
  if (!rows.length) return
  const width = Math.max(...rows.map(([, label]) => label.length)) + 3
  const lines = ['', `orbis in headless Chromium, 960 x 540 canvas at 1x`, `renderer: ${renderer}`]
  const sections = new Map<string, string[]>()
  for (const [heading, label, value] of rows) {
    if (!sections.has(heading)) sections.set(heading, [])
    sections.get(heading)!.push(`    ${label.padEnd(width)}${value}`)
  }
  for (const [heading, entries] of sections) lines.push('', `  ${heading}`, ...entries)
  console.log(lines.join('\n') + '\n')
})

describe('frames', () => {
  it.each<[string, GlobeOptions, number, number]>([
    ['default settings', {}, PROFILE.frames, PROFILE.frameBudget[0]],
    ['dotDensity 2.5', { dotDensity: 2.5 }, PROFILE.denseFrames, PROFILE.frameBudget[1]],
    ['everywhere, dotDensity 2.5', { dotsOn: 'everywhere', dotDensity: 2.5 }, PROFILE.denseFrames, PROFILE.frameBudget[2]],
  ])('step() at %s', async (label, options, frames, budget) => {
    rows.push(['ms to create a globe and draw its first frame', label, ms(await call('create', options))])
    await call('frames', Math.min(frames, 30), 1 / 60)
    const cost = await call('frames', frames, 1 / 60)
    rows.push([`ms per step(), JS only`, `${label} (${frames} frames)`, timing(cost.js)])
    rows.push([`ms per step(), until the GPU has drawn it`, `${label} (${frames} frames)`, timing(cost.drawn)])
    // One draw call: the JS side of a frame costs the same at any dot count.
    expect(cost.js.median, 'JS ms per frame').toBeLessThan(PROFILE.jsBudget)
    expect(cost.drawn.median, 'ms per drawn frame').toBeLessThan(budget)
  })
})

describe('set() by kind of change', () => {
  const costs = new Map<string, Cost>()

  beforeAll(async () => {
    await call('create', {})
    await call('frames', 10, 1 / 60)
  })

  it.each<[string, string, GlobeOptions, GlobeOptions]>([
    ['no change, a redraw', 'baseline', { dotColor: '#1f3b80' }, { dotColor: '#1f3b80' }],
    ['uniform write', 'dotColor', { dotColor: '#ffffff' }, { dotColor: '#1f3b80' }],
    ['uniform write', 'twinkleLift', { twinkleLift: 0.5 }, { twinkleLift: 0 }],
    ['uniform write', 'oceanColor', { oceanColor: '#000000' }, { oceanColor: '#1a2744' }],
    ['uniform write', 'spotColor', { spotColor: '#ffffff' }, { spotColor: '#ff533d' }],
    ['reshape', 'dotSides', { dotSides: 6 }, { dotSides: 5 }],
    ['reshape', 'dotSize', { dotSize: 0.2 }, { dotSize: 0.12 }],
    ['rebuild', 'dotDensity', { dotDensity: 1.05 }, { dotDensity: 1 }],
    ['rebuild', 'dotsOn', { dotsOn: 'everywhere' }, { dotsOn: 'land' }],
    ['rebuild', 'seed', { seed: 8 }, { seed: 7 }],
  ])('%s: %s', async (kind, key, a, b) => {
    await call('setCost', a, b, 4)
    const cost = await call('setCost', a, b, PROFILE.setReps)
    costs.set(key, cost)
    rows.push(['ms per set(), JS only', `${kind}: ${key}`, timing(cost.js)])
    rows.push(['ms per set(), until the redraw it triggers is drawn', `${kind}: ${key}`, timing(cost.drawn)])
    expect(cost.drawn.median).toBeLessThan(kind === 'rebuild' ? PROFILE.setBudget[1] : PROFILE.setBudget[0])
  })

  it('a uniform write costs about a redraw; a reshape costs a small share of a rebuild', () => {
    const js = (key: string) => costs.get(key)!.js.median
    // A rebuild takes over 1 ms; a uniform write or reshape that rebuilt by mistake would cross these lines.
    expect(js('dotColor')).toBeLessThan(js('baseline') * 3 + 0.25)
    expect(js('twinkleLift')).toBeLessThan(js('baseline') * 3 + 0.25)
    expect(js('dotSides') * 3).toBeLessThan(js('dotDensity'))
    expect(js('dotSize') * 3).toBeLessThan(js('dotsOn'))
  })
})

describe('memory', () => {
  const section = `JS heap over ${PROFILE.heapFrames} frames`
  const allocated = 'allocated per frame, garbage included, by who allocated it'
  let orbisPerFrame = Number.NaN
  /**
   * Allocation sizes the JIT makes on its own in orbis's frame code: a boxed
   * number (12 B), and a for...of iterator and its result (20 B, or 44 B
   * together). Anything else is an object the code itself creates.
   */
  const JIT_SIZES = new Set([12, 20, 44])

  it('the frame loop allocates next to nothing, and orbis itself almost none of it', async () => {
    // Spots lit but never handing off: once they have risen, every frame does the same work.
    await call('create', { ...HEAP_OPTIONS, swapEvery: 1e9 })
    const heap: HeapGrowth = await call('heap', PROFILE.heapFrames)
    rows.push([section, 'spots lit, no hand-offs: grown', `${kib(heap.grown)}   ${perFrame(heap.grown, heap.frames)}`])
    rows.push([section, 'spots lit, no hand-offs: kept after GC', kib(heap.retained)])
    expect(Number.isNaN(heap.grown), 'performance.memory is missing').toBe(false)

    const cdp = await page.context().newCDPSession(page)
    const { byOwner, inOrbis, orbisBySize } = await allocationsDuring(cdp, () => call('frames', PROFILE.heapFrames, 1 / 60))
    await cdp.detach()
    orbisPerFrame = byOwner.orbis / PROFILE.heapFrames
    for (const [owner, bytes] of Object.entries(byOwner)) rows.push([allocated, owner, perFrame(bytes, PROFILE.heapFrames)])
    for (const [site, bytes] of [...inOrbis].sort((a, b) => b[1] - a[1]).slice(0, 5)) {
      rows.push([allocated, `  orbis: ${site}`, perFrame(bytes, PROFILE.heapFrames)])
    }
    // 12 B is a boxed number; 20 B and 44 B are for...of iterator objects.
    for (const [size, bytes] of [...orbisBySize].sort((a, b) => b[1] - a[1]).slice(0, 4)) {
      rows.push([allocated, `  orbis: ${size} B allocations`, perFrame(bytes, PROFILE.heapFrames)])
    }

    expect(heap.grown / heap.frames, 'bytes allocated per frame').toBeLessThan(4096)
    expect(heap.retained, 'bytes kept').toBeLessThan(512 * 1024)
    // Until the bug below is fixed, the loop iterators are left out: how many
    // there are depends on how far V8 has optimised the code, so on the run.
    let boxed = 0
    let created = 0
    for (const [size, bytes] of orbisBySize) {
      if (size === 12) boxed += bytes
      else if (!JIT_SIZES.has(size)) created += bytes
    }
    rows.push([allocated, 'orbis, objects it creates itself', perFrame(created, PROFILE.heapFrames)])
    expect(boxed / PROFILE.heapFrames, 'bytes of boxed numbers orbis makes per frame').toBeLessThan(64)
    // A Vector3, an array or a closure a frame is 16 B or more. What is left now is a few rare allocations.
    expect(created / PROFILE.heapFrames, 'bytes of objects orbis creates per frame').toBeLessThan(16)
  })

  // The frame loop uses indexed loops: a for...of allocates an iterator and a
  // result object per item until V8's top tier optimises it. What is left is
  // about 24 B a frame (two boxed numbers), so this bound catches a single
  // small object a frame.
  it('orbis code allocates under 40 B a frame', () => {
    expect(orbisPerFrame, 'bytes orbis allocates per frame').toBeLessThan(40)
  })

  it('hand-offs allocate a little, and none of it is kept', async () => {
    await call('create', { ...HEAP_OPTIONS, swapEvery: 0.5 })
    const heap = await call('heap', PROFILE.heapFrames)
    rows.push([section, 'spots handing off every 0.5 s: grown', `${kib(heap.grown)}   ${perFrame(heap.grown, heap.frames)}`])
    rows.push([section, 'spots handing off every 0.5 s: kept after GC', kib(heap.retained)])
    expect(heap.grown / heap.frames).toBeLessThan(8192)
    expect(heap.retained).toBeLessThan(512 * 1024)
  })

  it(`creating and destroying globes keeps nothing, in JS or on the GPU`, async () => {
    const heapNow = () =>
      page.evaluate(() => {
        window.gc?.()
        window.gc?.()
        return performance.memory!.usedJSHeapSize
      })
    await call('create', HEAP_OPTIONS)
    await call('destroy')
    const before = await heapNow()
    const gpuBefore = await call('gpuObjects')
    let gpuLive = gpuBefore
    for (let i = 0; i < PROFILE.globes; i++) {
      await call('create', { ...HEAP_OPTIONS, seed: i })
      await call('frames', 2, 1 / 60)
      if (i === 0) gpuLive = await call('gpuObjects')
    }
    await call('destroy')
    const kept = (await heapNow()) - before
    const gpuAfter = await call('gpuObjects')
    const gpuLeft = (kind: string) => gpuAfter[kind] - gpuBefore[kind]
    rows.push(['lifecycle', `heap kept after ${PROFILE.globes} create + destroy`, kib(kept)])
    for (const kind of Object.keys(gpuAfter)) {
      const name = kind === 'VertexArray' ? 'vertex arrays' : `${kind.toLowerCase()}s`
      rows.push(['lifecycle', `WebGL ${name} left after ${PROFILE.globes} create + destroy`, String(gpuLeft(kind))])
    }
    expect(gpuLive.Buffer - gpuBefore.Buffer, 'a live globe holds WebGL buffers, or the counter is broken').toBeGreaterThan(0)
    for (const kind of ['Buffer', 'Program', 'VertexArray']) expect(gpuLeft(kind), `WebGL ${kind}s left`).toBe(0)
    // three.js makes four 1 x 1 placeholder textures per renderer and never deletes them; orbis makes no textures of its own.
    expect(gpuLeft('Texture'), 'WebGL textures left').toBeLessThanOrEqual(4 * PROFILE.globes)
    expect(kept).toBeLessThan(4 * 1024 * 1024)
  })
})

describe('reduced motion', () => {
  // createGlobe holds spots still with a huge but finite swapEvery: applyChanges
  // rejects Infinity with a warning, and spots would keep handing off.
  it('holds still without a warning', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const before = (await call('warnings')).length
    await call('create', { ...HEAP_OPTIONS, autoplay: true })
    await call('destroy')
    await page.emulateMedia({ reducedMotion: null })
    expect((await call('warnings')).slice(before)).toEqual([])
  })
})
