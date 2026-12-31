import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// The real-browser benchmark: npm run test:browser. Slow, so kept out of `npm test`.
export default defineConfig({
  root: fileURLToPath(new URL('../..', import.meta.url)),
  test: {
    environment: 'node',
    include: ['tests/browser/**/*.test.ts'],
    silent: false,
    // SwiftShader on a slow CI runner can take several seconds a frame at high density.
    testTimeout: 300_000,
    hookTimeout: 120_000,
    fileParallelism: false,
  },
})
