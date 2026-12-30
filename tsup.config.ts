import { defineConfig, type Options } from 'tsup'

const USE_CLIENT = /^['"]use client['"]/

/**
 * Makes sure the built React entry starts with 'use client', so Next.js App
 * Router can import it from a server component. esbuild keeps the directive
 * from the source file; this only adds it if a future build drops it.
 */
const useClient: NonNullable<Options['plugins']>[number] = {
  name: 'use-client',
  renderChunk(code, chunk) {
    if (chunk.entryPoint !== 'src/react/index.ts' || USE_CLIENT.test(code)) return undefined
    return { code: `'use client';\n${code}` }
  },
}

export default defineConfig({
  entry: { index: 'src/index.ts', 'react/index': 'src/react/index.ts' },
  format: ['esm'],
  target: 'es2022',
  platform: 'browser',
  dts: true,
  clean: true,
  splitting: true,
  // esbuild already drops unused code. tsup's extra Rollup pass would strip the 'use client' line, so it stays off.
  treeshake: false,
  // Peers stay imports, subpaths too (three/addons/...), so the app's bundler dedupes them.
  external: ['three', /^three\//, 'react', 'react-dom', /^react\//],
  plugins: [useClient],
})
