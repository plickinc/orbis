<img src="media/banner.png" alt="orbis: a dotted globe that lights up real places" width="100%">

**A dotted WebGL globe that lights up real places.** One draw call, smooth on any screen, and every detail is a setting you can change while it runs.

**[Try every setting live](https://plick.com/github/orbis)**

```sh
npm i github:plickinc/orbis three
```

## Quick start

The canvas fills its parent, so give the parent a size.

```html
<div style="height: 600px"><canvas id="globe"></canvas></div>
```

```ts
import { createGlobe } from '@plickinc/orbis'

const globe = createGlobe(document.querySelector('canvas')!, {
  spots: [
    { id: 'austin', lat: 30.27, lon: -97.74 },
    { id: 'london', lat: 51.51, lon: -0.13 },
    { id: 'tokyo', lat: 35.68, lon: 139.69 },
  ],
  onSpotClick: (spot) => console.log(spot.id),
})
```

## React

```tsx
import { OrbisGlobe } from '@plickinc/orbis/react'

const spots = [
  { id: 'austin', lat: 30.27, lon: -97.74, data: { name: 'Austin' } },
  { id: 'london', lat: 51.51, lon: -0.13, data: { name: 'London' } },
]

export function Hero() {
  return (
    <div style={{ height: 600 }}>
      <OrbisGlobe spots={spots} spinSpeed={6} renderCard={(spot) => <div className="card">{spot.data?.name}</div>} />
    </div>
  )
}
```

Every setting is a prop. Change one and the globe updates in place; nothing remounts. Spots are compared by identity, so keep the array outside the component or in `useMemo`.

| Prop | What it does |
| --- | --- |
| any setting | Every setting below, by the same name. |
| `spots` | Places that can light up: `{ id, lat, lon, data? }`. |
| `onSpotHover` `onSpotClick` | Called with the spot (and, for hover, where it is on screen). |
| `renderCard` | Draws a card beside the hovered spot. It stays open while the pointer is on it. |
| `cardWidth` | Card width in px, used to keep it on screen. Default `256`. |
| `label` | Names the globe for screen readers. Without it the globe is treated as decoration. |
| `className` `style` | For the wrapper, which fills its parent. |
| `ref` | The running `Globe`, for `set()`, `step()` and friends. |

The React entry ships with `'use client'`, so it drops straight into a Next.js App Router page. `react` and `react-dom` are optional peers: the core never imports them.

## Change anything while it runs

```ts
globe.set({ dotSides: 6, dotColor: '#2b4a9a' }) // only the dots rebuild
globe.set({ spots: nextSpots })                 // new places, same globe
globe.config.zoom                               // the settings in effect now
globe.destroy()                                 // stop and free the GPU
```

`set` takes any mix of settings, rebuilds only what they touch, and redraws even when `autoplay` is off. Out-of-range numbers are clamped and invalid values are skipped with a console warning, so a bad value never breaks the render.

| Method | What it does |
| --- | --- |
| `set(changes)` | Change any settings, the spots or the callbacks. |
| `config` | The settings in effect right now (read only). |
| `step(seconds)` | Advance by `seconds` and draw one frame. |
| `holdHover(hold)` | Keep the current hover open, for example while the pointer is on your card. |
| `destroy()` | Stop and free every GPU resource. |

Also exported: `DEFAULT_CONFIG`, `THEMES`, `PRESETS`, `CONFIG_SCHEMA`, plus `isLand(lat, lon)`, `snapToDot(lat, lon, density)` and `latLonToVector(lat, lon, radius)` for placing your own things on the globe.

## Settings

Sizes on the sphere are in globe units (its radius is 24), angles in degrees, durations in seconds.

<!-- settings:start -->

### Globe

| Setting | Default | What it does |
| --- | --- | --- |
| `showOcean` | `true` | Draw the sphere under the dots. Off, the dots float in space. |
| `oceanColor` | `'#1a2744'` | Colour of the sphere, any CSS colour. |
| `oceanOpacity` | `0.9` | 0 is see-through (the far side's dots show), 1 is solid. Range 0 to 1. |
| `oceanShading` | `0.35` | How much the ocean darkens toward its edge, for depth. The middle of the globe is always exactly `oceanColor`; 0 is flat. Range 0 to 1. |
| `backgroundColor` | `null` | Fill behind the globe, any CSS colour. `null` leaves the canvas transparent, so the page shows through. |

### Dots

| Setting | Default | What it does |
| --- | --- | --- |
| `dotsOn` | `'land'` | Where dots go: on the continents, on the sea, all over, or nowhere. |
| `dotSides` | `5` | Corners on every dot: 3 is a triangle, 4 a diamond, 6 a hexagon, 32 a circle. Whole number, 3 to 64. Lit spots use the same shape. |
| `dotRotation` | `0` | Turns every dot, in degrees. A 4-sided dot at 45 is a square. |
| `dotSize` | `0.12` | Radius of a dot, in globe units (the globe's radius is 24). |
| `dotDensity` | `1` | Dots per degree of latitude and longitude. 1 is about one dot per degree. Range 0.05 to 5; the dot count grows with the square of this. |
| `dotColor` | `'#1f3b80'` | Colour of a dot at rest, any CSS colour. |
| `dotHighlight` | `'#4a71d3'` | The colour dots twinkle toward, any CSS colour. |
| `twinkleAmount` | `1` | How far toward `dotHighlight` dots twinkle: 0 never, 1 all the way. |
| `twinkleSpeed` | `1.2` | How fast dots twinkle. At 1 each dot pulses once every π (about 3.1) seconds; 0 freezes them. |
| `twinkleLift` | `0` | How far a dot rises off the globe as it twinkles, in globe units (the globe's radius is 24). 0 keeps dots on the surface. Range 0 to 3. |
| `twinkleGrow` | `0` | How much a dot swells as it twinkles: 1 doubles it at its brightest. Range 0 to 2. |
| `dotLift` | `0` | How high every dot floats above the globe, in globe units. Range 0 to 4. |
| `dotScatter` | `0` | Gives each dot its own random height, up to this many globe units, for a terrain look. Range 0 to 4. |
| `dotOpacity` | `1` | Opacity of the dots: 1 is solid, lower lets the ocean show through. Range 0 to 1. |

### Spots

| Setting | Default | What it does |
| --- | --- | --- |
| `litSpots` | `6` | How many places are lit at once. 0 turns spots off. Whole number. |
| `spotColor` | `'#ff533d'` | Colour of a lit spot, any CSS colour. |
| `spotSize` | `0.16` | Radius of a lit spot, in globe units. A little bigger than `dotSize`, so it covers the dot beneath. |
| `swapEvery` | `3.5` | Seconds between one lit spot handing off to another place. At least 0.1. |
| `spotLift` | `0.15` | How far a lit spot stands out of the globe at rest, in globe units. |
| `spotHoverLift` | `0.3` | How far a lit spot stands out while hovered, in globe units. |
| `riseDuration` | `0.9` | Seconds a spot takes to rise out of the globe. Sinking takes 80% of this. |

### Framing

| Setting | Default | What it does |
| --- | --- | --- |
| `zoom` | `1` | 1 fits the globe inside its container; above 1 it grows past the edges. Range 0.05 to 20. |
| `offsetX` | `0` | Slides the globe right, as a share of the container's width. 0.5 puts its centre on the right edge. Range -1 to 1. |
| `offsetY` | `0` | Slides the globe down, as a share of the container's height. 0.5 puts its centre on the bottom edge. Range -1 to 1. |
| `centerOn` | `null` | Face this place at the start, in degrees. `null` faces the middle of the spots. |
| `tilt` | `0` | Extra tilt toward the viewer at the start, in degrees. Range -90 to 90. |

### Motion

| Setting | Default | What it does |
| --- | --- | --- |
| `spinSpeed` | `4.2` | Spin, in degrees per second. Negative turns the other way; 0 holds still. |
| `draggable` | `true` | Let visitors drag to turn the globe. |
| `dragTiltLimit` | `34` | How far up or down a drag may tip the globe, in degrees. Range 0 to 90. |
| `pressDepth` | `1.2` | How far dots push out while the globe is pressed, in globe units. 0 turns it off. |

### Interaction

| Setting | Default | What it does |
| --- | --- | --- |
| `minInteractiveWidth` | `768` | Below this viewport width, in px, hover, tap-to-hover and drag are off. 0 lets phones turn the globe and tap spots; vertical swipes scroll the page either way. |
| `hitRadius` | `16` | On-screen radius, in px, within which a spot counts as hovered. |
| `hoverGrace` | `300` | Milliseconds a hover survives the pointer leaving its spot, so it can reach a card. |

### Running

| Setting | Default | What it does |
| --- | --- | --- |
| `seed` | `null` | Same seed, same globe every time: twinkle phases and which places light up. `null` gives a fresh one on each load. |
| `autoplay` | `true` | Render on its own. Set false to draw frames yourself with `globe.step()`. |
| `respectReducedMotion` | `true` | Hold still (no spin, twinkle or hand-offs) when the visitor's system asks for reduced motion. Only applies while `autoplay` is on. |
| `maxPixelRatio` | `2` | Upper limit on device pixel ratio. Lower is faster on big retina screens. Range 0.25 to 4. |

<!-- settings:end -->

## Themes

Thirteen colour themes. Each sets the background, ocean, dots and spots as one palette, so switching with `set()` replaces the last theme completely.

```ts
import { createGlobe, THEMES } from '@plickinc/orbis'

const globe = createGlobe(canvas, { ...THEMES.frost })
globe.set(THEMES.terminal)
```

| Theme | Look |
| --- | --- |
| `plick` | The plick.com globe: deep navy, blue dots, orange spots. |
| `paper` | Warm paper white with ink dots. |
| `mint` | Soft mint with deep teal dots. |
| `sky` | Pale sky with cobalt dots. |
| `frost` | Arctic slate and ice blue. |
| `solar` | Deep teal with hexagon dots and amber spots. |
| `rose` | Dusky violet with rose dots and gold spots. |
| `synthwave` | Neon violet on a see-through indigo globe, white spots. |
| `deepSea` | The map inside out: glowing cyan seas, dark continents. |
| `sunset` | Coral and gold on deep plum, white spots. |
| `sequin` | Gold sequins on navy velvet, crimson spots. |
| `glass` | No sphere: fine silver dots hang in space. |
| `terminal` | Phosphor green square pixels on black. |

The ocean always shows exactly the colour you give it in the middle of the globe; `oceanShading` only darkens the edge, and 0 makes it flat.

## Presets

Ready-made shapes that set only a few settings each, so they stack and anything can still be overridden.

```ts
import { createGlobe, PRESETS } from '@plickinc/orbis'

createGlobe(canvas, { ...PRESETS.floating, ...PRESETS.round, dotColor: '#ffffff' })
globe.set(PRESETS.still)
```

| Preset | Look |
| --- | --- |
| `minimal` | The dotted globe with no lit spots, no twinkle and no press. |
| `sphere` | Just the ball: no dots and no spots. |
| `floating` | The dots with no sphere under them, hanging in space. |
| `still` | Nothing moves on its own. Good for `prefers-reduced-motion`. |
| `fine` | Twice the dots at half the size. |
| `round` | Round dots. |
| `square` | Square dots. |

## Build your own settings panel

`CONFIG_SCHEMA` describes every setting: its kind (`number`, `color`, `boolean`, `choice`, `place`), its group, its limits and a sensible slider range. Loop over it to draw a control for each one and pass changes to `globe.set()`.

```ts
import { CONFIG_SCHEMA, type ConfigKey } from '@plickinc/orbis'

for (const [key, setting] of Object.entries(CONFIG_SCHEMA)) {
  if (setting.kind !== 'number') continue
  const input = Object.assign(document.createElement('input'), { type: 'range' })
  ;[input.min, input.max, input.step] = setting.slider.map(String)
  input.value = String(globe.config[key as ConfigKey])
  input.oninput = () => globe.set({ [key]: input.valueAsNumber })
  panel.append(input)
}
```

## Recipes

**Just a globe.** No dots, no spots, nothing else. Same as `PRESETS.sphere`.

```ts
createGlobe(canvas, { dotsOn: 'none', litSpots: 0 })
```

**Hexagon dots.**

```ts
createGlobe(canvas, { dotSides: 6, dotSize: 0.14 })
```

**Terrain.** Give every dot its own height, and let dots rise as they twinkle.

```ts
createGlobe(canvas, { dotScatter: 1.5, twinkleLift: 0.6 })
```

**Breathing dots.** Dots swell as they twinkle.

```ts
createGlobe(canvas, { twinkleGrow: 0.8, twinkleSpeed: 0.8 })
```

**Off-centre hero.** Slide the globe right and let it run off the edge, leaving room for a headline.

```ts
createGlobe(canvas, { offsetX: 0.3, zoom: 1.4 })
```

**Recording frames.** Turn off the loop and draw each frame yourself. The same `seed` gives the same globe every time.

```ts
const globe = createGlobe(canvas, { autoplay: false, seed: 7 })
const frames: string[] = []
for (let i = 0; i < 240; i++) {
  globe.step(1 / 60)
  frames.push(canvas.toDataURL())
}
```

## Performance

- **One draw call** for the whole dot field: every dot is one mesh and one shader.
- **Pauses off screen.** The loop runs only while the canvas is visible, so a globe you scrolled past costs nothing.
- **Time-based motion.** Spin and twinkle run on seconds, not frames, so they look the same at 60 Hz and 120 Hz.
- **Almost no garbage per frame.** Vectors and arrays are reused: orbis itself allocates about 24 bytes a frame, and a test keeps it under 40.
- **Only what changed rebuilds.** Colours, opacity, twinkle and depth are uniform writes; dot shape reshapes in place; only placement and density rebuild the field.
- **Hidden spots cost nothing.** A spot that is not lit is not drawn at all.
- **Capped pixel ratio.** `maxPixelRatio` keeps big retina screens fast.
- **Touch friendly.** Sideways swipes turn the globe, vertical swipes always scroll the page, and a tap on a lit spot works like a hover. Below `minInteractiveWidth` hover and drag turn off entirely; set it to `0` to keep them on phones.
- **Calm by default.** With `respectReducedMotion` on, visitors who ask their system for less motion get a still globe.

## Testing

```sh
npm test               # unit tests and performance budgets, about 1 s
npm run bench          # the same work as plain numbers, no budgets
npm run test:browser   # real Chromium: frame times, set() costs, memory and leaks
```

The browser suite draws real frames through Playwright, on Metal on macOS and SwiftShader elsewhere (`ORBIS_GL=swiftshader` forces it). It checks frame and `set()` budgets, that a reshape costs a fraction of a rebuild, how much orbis allocates per frame, and that 100 create and destroy cycles leave no WebGL buffers or programs behind. On an M4 Pro a default frame takes about 0.26 ms to draw, 0.015 ms of it in JavaScript. [tests/README.md](tests/README.md) has the details.

## Browser support

Any browser with WebGL 2: current Chrome, Edge and Firefox, and Safari 15 or later on macOS and iOS. `three` (0.160 or later) is a peer dependency, so your app keeps one copy.

## License

MIT © 2026 Plick, Inc.
