# Tests

| Folder | What it covers | Runs in |
| --- | --- | --- |
| `unit/` | Settings (defaults, clamping, invalid values, change tracking), the schema matching `DEFAULT_CONFIG` key for key, presets, the land mask, coordinates and dot snapping, seeded random, colours, tweens, the dot field (counts, reshape, same seed same globe), and that each layer rebuilds only what a setting touches. | Node |
| `perf/` | Time budgets for building and reshaping the dot field and for resolving and applying settings (`budgets.test.ts`), plus benchmarks of the same with no budgets (`globe.bench.ts`). | Node |
| `browser/` | A real globe in headless Chromium: ms per `step()` over 600 frames, the cost of each kind of `set()`, JS heap growth over 3,000 frames, a census of who allocated what, and the JS heap and WebGL objects left after creating and destroying 100 globes. Prints a table. | Chromium, via Playwright and Vite |
| `support/` | Shared helpers: a layer context that runs without a renderer, a timer, and sample places. | |

## Commands

```sh
npm test               # unit and perf, a second or two
npm run test:unit      # unit only (also part of npm run check)
npm run bench          # benchmark numbers, no budgets
npm run test:browser   # the real-browser benchmark
```

`npm run test:browser` needs Chromium once: `npx playwright install chromium`.

It draws on the GPU on macOS and with SwiftShader (on the CPU) elsewhere, such as CI.
SwiftShader is far slower at drawing the dot field, so it runs fewer frames against looser
budgets. Pick a backend with `ORBIS_GL`:

```sh
ORBIS_GL=swiftshader npm run test:browser   # metal, gl, vulkan or d3d11 also work where available
```

A test marked `.fails` pins a known bug in `src/`, with a comment saying what it is. Once the bug
is fixed the test starts failing; remove `.fails` then. There are none right now.

## Budgets

Time budgets are several times the median on a recent laptop, checked against the median of
repeated runs, so a slow machine passes and only a real regression fails. If one fails, run
`npm run bench` before and after the change to see the difference.
