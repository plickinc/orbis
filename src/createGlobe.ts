import { Group, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { frame, FOV } from './camera/frame'
import { orient } from './camera/orient'
import { applyChanges, EVERY_CHANGE, resolveConfig, touches, type Changes } from './config/changes'
import type { GlobeConfig } from './config/GlobeConfig'
import { createControls, updateControls } from './input/controls'
import { PointerInput } from './input/PointerInput'
import { DotLayer } from './layers/DotLayer'
import type { Layer, LayerContext } from './layers/Layer'
import { OceanLayer } from './layers/OceanLayer'
import { SPOT_REBUILD_KEYS, SpotLayer } from './layers/SpotLayer'
import { createSharedUniforms } from './shaders/SharedUniforms'
import type { Globe, GlobeEvents, GlobeOptions, GlobeSpot } from './types'
import { createRandom } from './util/createRandom'
import { Tweens } from './util/Tweens'

/** What changes for visitors who ask for reduced motion: no spin, no twinkle, no hand-offs, spots appear without rising. */
const STILL: Partial<GlobeConfig> = { spinSpeed: 0, twinkleSpeed: 0, swapEvery: 1e9, riseDuration: 0 }

/** Longest step the loop takes, in seconds, so a stalled tab resumes without a jump. */
const MAX_STEP = 0.1

/**
 * Draws a dotted globe into `canvas`, filling the canvas's parent element.
 *
 * Every dot is one mesh and one shader. The loop runs only while the canvas is
 * on screen, the tab is visible and the WebGL context is alive, and motion is
 * time-based, so it is smooth on any refresh rate and costs nothing when unseen.
 * Without WebGL it draws nothing and the page carries on.
 */
export function createGlobe<T = unknown>(canvas: HTMLCanvasElement, options: GlobeOptions<T> = {}): Globe<T> {
  const { spots: initialPlaces = [], onSpotHover, onSpotClick, ...settings } = options
  // One object for the life of the globe, so `set()` can swap callbacks in place.
  const events: GlobeEvents<T> = { onSpotHover, onSpotClick }
  // `config` is what was asked for; `live` is what the layers draw, the same
  // but held still when the visitor prefers reduced motion.
  const config = resolveConfig(settings)
  const live = { ...config }
  // The canvas fills its parent. Without a CSS size it would show at its
  // pixel size, which on a 2x screen is twice too big.
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' })

  const renderer = createRenderer(canvas)
  if (!renderer) return createBlankGlobe(config)

  const container = canvas.parentElement ?? canvas
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let places: readonly GlobeSpot<T>[] = initialPlaces
  let random = createRandom(live.seed ?? undefined)
  let destroyed = false

  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 1, 1000)
  camera.position.set(0, 0, 100)
  // Everything that turns with the earth.
  const group = new Group()
  scene.add(group)

  const ctx: LayerContext<T> = {
    config: live,
    group,
    shared: createSharedUniforms(),
    tweens: new Tweens(),
    random: () => random,
    places: () => places,
  }
  const ocean = new OceanLayer(ctx)
  const dots = new DotLayer(ctx)
  const spots = new SpotLayer(ctx)
  const layers: Layer[] = [ocean, dots, spots]

  const controls = createControls(camera, canvas)
  const pointer = new PointerInput<T>({ canvas, camera, ocean: ocean.mesh, spots, shared: ctx.shared, tweens: ctx.tweens, config: live, events })
  // Rebuilt spots are new objects, so a hover on an old one must end.
  spots.onRebuild = pointer.endHover

  /** Brings `live` up to date with `config` and returns what changed in it. */
  const sync = (): Changes => {
    // A host drawing its own frames with `step()` has chosen its motion.
    const still = config.autoplay && reducedMotion.matches && config.respectReducedMotion
    return applyChanges(live, still ? { ...config, ...STILL } : config)
  }

  const paintBackground = () => {
    if (live.backgroundColor) renderer.setClearColor(live.backgroundColor, 1)
    else renderer.setClearColor(0x000000, 0)
  }

  const resize = () => {
    const width = container.clientWidth
    const height = container.clientHeight
    // A hidden or collapsed container has no size, and fitting the globe to
    // zero would put the camera at infinity for good.
    if (width && height) frame(camera, renderer, width, height, live)
  }

  const apply = (changes: Changes, placesChanged: boolean) => {
    if (touches(changes, 'seed')) random = createRandom(live.seed ?? undefined)
    if (touches(changes, 'backgroundColor')) paintBackground()
    for (const layer of layers) layer.apply(changes)
    // New places relight the spots, unless a setting already did.
    if (placesChanged && !touches(changes, ...SPOT_REBUILD_KEYS)) spots.rebuild()
    if (placesChanged || touches(changes, 'centerOn', 'tilt')) orient(group, camera, live, places)
    if (touches(changes, 'zoom', 'offsetX', 'offsetY', 'maxPixelRatio')) resize()
    if (touches(changes, 'autoplay')) play()
  }

  // Reused every frame, so the loop allocates nothing.
  const controlState = { interactive: false, holding: false }
  const step = (dt: number) => {
    if (destroyed) return
    ctx.tweens.update(dt)
    // Indexed, not for...of: an iterator would allocate every frame until V8 fully optimises the loop.
    for (let i = 0; i < layers.length; i++) layers[i].update?.(dt)
    pointer.update()
    controlState.interactive = pointer.interactive
    // Hold still while a spot is hovered, so it can be clicked.
    controlState.holding = !!pointer.hovered || pointer.pressed
    updateControls(controls, live, controlState, dt)
    renderer.render(scene, camera)
  }

  let frameId = 0
  let lastFrame = 0
  let onScreen = true
  let contextLost = false
  const tick = (now: number) => {
    frameId = requestAnimationFrame(tick)
    step(Math.min(Math.max(now - lastFrame, 0) / 1000, MAX_STEP))
    lastFrame = now
  }
  function play() {
    cancelAnimationFrame(frameId)
    frameId = 0
    if (destroyed || contextLost || !live.autoplay || !onScreen || document.hidden) return
    lastFrame = performance.now()
    frameId = requestAnimationFrame(tick)
  }
  // With no loop running nothing redraws on its own, so a change is drawn now.
  const drawIfPaused = () => {
    if (!frameId && !destroyed) renderer.render(scene, camera)
  }

  const onResize = () => {
    resize()
    // Resizing the drawing buffer clears it.
    drawIfPaused()
  }
  const resizeObserver = new ResizeObserver(onResize)
  const intersectionObserver = new IntersectionObserver((entries) => {
    onScreen = entries.some((entry) => entry.isIntersecting)
    play()
  })

  // Moving to a screen of another pixel density changes no CSS size, so
  // ResizeObserver misses it; a resolution query that stops matching does not.
  let density: MediaQueryList | null = null
  const watchDensity = () => {
    density?.removeEventListener('change', onDensityChange)
    density = matchMedia(`(resolution: ${devicePixelRatio}dppx)`)
    density.addEventListener('change', onDensityChange)
  }
  const onDensityChange = () => {
    watchDensity()
    onResize()
  }

  const onMotionChange = () => {
    apply(sync(), false)
    drawIfPaused()
  }
  // three.js keeps every resource on the JS side and reuploads it once the
  // context returns, but it forgets the clear colour.
  const onContextLost = () => {
    contextLost = true
    play()
  }
  const onContextRestored = () => {
    contextLost = false
    paintBackground()
    play()
    drawIfPaused()
  }

  sync()
  apply(EVERY_CHANGE, true)
  resizeObserver.observe(container)
  intersectionObserver.observe(canvas)
  watchDensity()
  reducedMotion.addEventListener('change', onMotionChange)
  document.addEventListener('visibilitychange', play)
  // Added after three.js's own listeners, so it has rebuilt its state first.
  canvas.addEventListener('webglcontextlost', onContextLost)
  canvas.addEventListener('webglcontextrestored', onContextRestored)

  return {
    config,
    step,
    set(options) {
      if (destroyed) return
      const { spots: newPlaces, onSpotHover, onSpotClick, ...settings } = options
      // `in`, not truthiness: passing `undefined` removes a callback.
      if ('onSpotHover' in options) events.onSpotHover = onSpotHover
      if ('onSpotClick' in options) events.onSpotClick = onSpotClick
      if (newPlaces) places = newPlaces
      applyChanges(config, settings)
      apply(sync(), !!newPlaces)
      drawIfPaused()
    },
    holdHover(hold) {
      if (!destroyed) pointer.holdHover(hold)
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      play()
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      density?.removeEventListener('change', onDensityChange)
      reducedMotion.removeEventListener('change', onMotionChange)
      document.removeEventListener('visibilitychange', play)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      pointer.dispose()
      for (const layer of layers) layer.dispose()
      ctx.tweens.clear()
      controls.dispose()
      renderer.dispose()
    },
  }
}

/** A renderer, or null where WebGL 2 is missing (old devices, blocklisted GPUs, some privacy modes). */
function createRenderer(canvas: HTMLCanvasElement): WebGLRenderer | null {
  try {
    // Default power preference: a page widget should not wake a laptop's discrete GPU.
    return new WebGLRenderer({ canvas, alpha: true, antialias: false, stencil: false })
  } catch (error) {
    console.warn('orbis: WebGL is unavailable, so the globe is not drawn.', error)
    return null
  }
}

/** Stands in where WebGL is missing: keeps its settings, draws nothing, never throws. */
function createBlankGlobe<T>(config: GlobeConfig): Globe<T> {
  return {
    config,
    set: ({ spots: _spots, onSpotHover: _hover, onSpotClick: _click, ...settings }) => void applyChanges(config, settings),
    step() {},
    holdHover() {},
    destroy() {},
  }
}
