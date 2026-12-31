import { defineConfig } from 'vitest/config'

// Unit and perf tests run in Node. The real-browser benchmark has its own config in tests/browser.
export default defineConfig({
  test: {
    environment: 'node',
    // The perf tests print a table of their numbers; show it even when they pass.
    silent: false,
    include: ['tests/unit/**/*.test.ts', 'tests/perf/**/*.test.ts'],
    benchmark: { include: ['tests/perf/**/*.bench.ts'] },
  },
})
