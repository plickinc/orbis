import { Clock, Group, HemisphereLight, PerspectiveCamera, PointLight, Scene, WebGLRenderer } from 'three'
import { frame, FOV } from './camera/frame'
import { orient } from './camera/orient'
import { applyChanges, resolveConfig, touches, type Changes, type ConfigKey } from './config/changes'
import { DEFAULT_CONFIG } from './config/GlobeConfig'
import { createControls, updateControls } from './input/controls'
import { PointerInput } from './input/PointerInput'
import { DotLayer } from './layers/DotLayer'
import type { Layer, LayerContext } from './layers/Layer'
import { OceanLayer } from './layers/OceanLayer'
import { SpotLayer } from './layers/SpotLayer'
import { createSharedUniforms } from './shaders/SharedUniforms'
import type { Globe, GlobeOptions, GlobeSpot } from './types'
import { createRandom } from './util/createRandom'
import { Tweens } from './util/Tweens'

/** Every setting, as a change: what `apply` sees once on creation. */
const ALL: Changes = new Set(Object.keys(DEFAULT_CONFIG) as ConfigKey[])

/**
 * Draws a dotted globe into `canvas`, filling the canvas's parent element.
 *
 * Every dot is one mesh and one shader, the loop runs only while the canvas
 * is on screen, and motion is time-based, so it is smooth on any refresh rate
 * and costs nothing once scrolled away.
 */
export function createGlobe<T = unknown>(canvas: HTMLCanvasElement, options: GlobeOptions<T> = {}): Globe<T> {
  const { spots: initialPlaces = [], onSpotHover, onSpotClick, ...settings } = options
  const config = resolveConfig(settings)
  const events = { onSpotHover, onSpotClick }
  const container = canvas.parentElement ?? canvas
  // The canvas fills its parent. Without a CSS size it would show at its
  // pixel size, which on a 2x screen is twice too big.
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' })

  let places: GlobeSpot<T>[] = initialPlaces
  let random = createRandom(config.seed ?? undefined)
  let elapsed = 0

  // ---- scene ------------------------------------------------------------------
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, stencil: false, powerPreference: 'high-performance' })
  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 1, 1000)
  camera.position.set(0, 0, 100)
  const light = new PointLight(0xffffff, 17, 200)
  light.position.set(-50, 0, 60)
  scene.add(light, new HemisphereLight(0xffffff, 0xffffff, 1.5))
  // Everything that turns with the earth.
  const group = new Group()
  scene.add(group)

  const ctx: LayerContext<T> = {
    config,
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
  const pointer = new PointerInput<T>({ canvas, camera, ocean: ocean.mesh, spots, shared: ctx.shared, tweens: ctx.tweens, config, events })

  // ---- sizing -----------------------------------------------------------------
  const resize = () => frame(camera, renderer, container.clientWidth, container.clientHeight, config)
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(container)

  // ---- settings -----------------------------------------------------------------
  const apply = (changes: Changes, placesChanged: boolean) => {
    if (touches(changes, 'seed')) random = createRandom(config.seed ?? undefined)
    if (touches(changes, 'backgroundColor')) {
      if (config.backgroundColor) renderer.setClearColor(config.backgroundColor, 1)
      else renderer.setClearColor(0x000000, 0)
    }
    for (const layer of layers) layer.apply(changes)
    if (placesChanged && !touches(changes, 'litSpots', 'dotSides', 'dotRotation', 'dotDensity', 'spotSize', 'swapEvery', 'seed')) {
      pointer.endHover()
      spots.rebuild()
    }
    if (placesChanged || touches(changes, 'centerOn', 'tilt')) orient(group, camera, config, places)
    if (touches(changes, 'zoom', 'offsetX', 'offsetY', 'maxPixelRatio')) resize()
    if (touches(changes, 'autoplay')) play()
  }

  // ---- loop -------------------------------------------------------------------
  const step = (dt: number) => {
    elapsed += dt
    ctx.tweens.update(dt)
    for (const layer of layers) layer.update(dt, elapsed)
    pointer.update()
    // Hold still while a spot is hovered, so it can be clicked.
    updateControls(controls, config, { interactive: pointer.interactive, holding: !!pointer.hovered || pointer.pressed }, dt)
    renderer.render(scene, camera)
  }

  const clock = new Clock()
  let frameId = 0
  let onScreen = true
  const tick = () => {
    frameId = requestAnimationFrame(tick)
    step(Math.min(clock.getDelta(), 0.1))
  }
  function play() {
    cancelAnimationFrame(frameId)
    if (!config.autoplay || !onScreen) return
    clock.getDelta()
    frameId = requestAnimationFrame(tick)
  }
  const visibility = new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting)
    play()
  })

  apply(ALL, true)
  resize()
  visibility.observe(canvas)

  return {
    config,
    step,
    set({ spots: newPlaces, ...patch }) {
      if (newPlaces) places = newPlaces
      apply(applyChanges(config, patch), !!newPlaces)
      // A paused globe still shows the change.
      if (!config.autoplay) renderer.render(scene, camera)
    },
    holdHover: (hold) => pointer.holdHover(hold),
    destroy() {
      cancelAnimationFrame(frameId)
      visibility.disconnect()
      resizeObserver.disconnect()
      pointer.dispose()
      for (const layer of layers) layer.dispose()
      ctx.tweens.clear()
      controls.dispose()
      renderer.dispose()
    },
  }
}
