# Conventions

A short list, so the code reads the same everywhere. When a rule and the code disagree, fix the code.

## Files and folders

- **A file is named after its main export, in that export's own casing.**
  `SpotLayer.ts` exports `class SpotLayer`. `createGlobe.ts` exports `createGlobe`.
  `GlobeConfig.ts` exports `interface GlobeConfig`. Open the file, find the thing.
- **A file of small related helpers, with no single main export, is named for its topic in camelCase:**
  `coordinates.ts`, `changes.ts`, `controls.ts`, `dots.ts`.
- `index.ts` exists only at the package entry points (`src/index.ts`, `src/react/index.ts`). No other barrels.
- `types.ts` holds the public types that several modules share.
- Folders are lowercase single words and say what lives inside: `layers/`, `shaders/`, `geometry/`, `geo/`,
  `camera/`, `input/`, `config/`, `util/`, `react/`.
- One concept per file. If a file needs a section header to be navigable, it wants to be two files.

## Names

- `PascalCase` for classes, interfaces, types and React components. `camelCase` for everything else.
  `UPPER_SNAKE_CASE` for fixed module-level values (`DOT_RADIUS`, `DEFAULT_CONFIG`).
- No `I` or `T` prefixes on types. Generic parameters are a single `T` when there is one obvious meaning,
  otherwise a word (`TData`).
- Acronyms are words: `loadHttpUrl`, `toJson`, not `loadHTTPURL`.
- Functions are verbs (`createGlobe`, `orient`, `frame`), values are nouns, booleans read as yes or no
  (`showOcean`, `draggable`, `isLand`, `interactive`). Callbacks are `onSomething`.
- Factories are `createX`. A stateful thing with a lifecycle is a class with `dispose()`.
- Public lifecycle is `destroy()` (it ends the whole globe, like the DOM); internal pieces `dispose()`
  their GPU resources, the three.js word.
- Spell words out. The only abbreviations are the universal ones: `lat`, `lon`, `dt`, `px`, `ctx`.

## Types

- `interface` for object shapes, `type` for unions, intersections, functions and three.js uniform maps
  (those need a `type`, because `ShaderMaterial` expects an index signature).
- String unions, never `enum`: `'land' | 'ocean' | 'everywhere' | 'none'`.
- No `any`. `unknown` at the edges, narrowed before use.
- Every export has an explicit type on its parameters and return value, so declarations can be built
  without a type checker (`isolatedDeclarations`).
- `import type` for anything used only as a type (`verbatimModuleSyntax`).
- `readonly` on anything that is not meant to change after construction.

## Settings

- Every setting lives in `GlobeConfig`, has a default in `DEFAULT_CONFIG`, and can be changed at runtime
  with `globe.set()`.
- Settings are in friendly units and the doc comment names them: **degrees** (never radians), **seconds**
  for durations, **milliseconds** only where the DOM uses them (`hoverGrace`), **px** for screen sizes,
  **globe units** for sizes on the sphere (its radius is 24).
- A layer reads settings from the live config each time it needs one, and rebuilds only what a change
  actually affects (`Layer.apply(changes)`).

## Comments

- Every export has a doc comment: what it is, its units, anything surprising.
- Inside functions, comment **why**, never what. If code needs a comment to say what it does, rename things.
- No em dashes. "plick" is lowercase; the company is Plick, Inc.

## Performance

- Nothing allocates in the per-frame path: reuse vectors and arrays.
- The dot field is one mesh and one draw call. Keep it that way.
- Every geometry, material and texture is disposed when it is replaced or the globe is destroyed.
- The loop only runs while the canvas is on screen and `autoplay` is on.
- Motion is time-based (`dt` in seconds), never frame-counted.
