import { defineConfig } from 'tsup'

export default defineConfig({
  entry: { index: 'src/index.ts', 'react/index': 'src/react/index.ts' },
  format: ['esm'],
  target: 'es2022',
  platform: 'browser',
  dts: true,
  clean: true,
  splitting: true,
  // esbuild keeps the React entry's 'use client' line and already drops unused
  // code; tsup's extra Rollup pass would strip that line, so it stays off.
  treeshake: false,
  // Peers stay imports, subpaths too (three/addons/...), so the app's bundler dedupes them.
  external: ['three', /^three\//, 'react', 'react-dom', /^react\//],
})
