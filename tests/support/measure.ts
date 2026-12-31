/** Timings of one measured task, in milliseconds. */
export interface Timing {
  readonly median: number
  readonly min: number
  readonly max: number
}

/**
 * Runs `task` a few times untimed to warm the JIT, then `runs` times timed.
 * The median is what budgets check: one slow run (a GC, another process) cannot fail a test.
 */
export function measure(task: () => void, runs = 9, warmups = 3): Timing {
  for (let i = 0; i < warmups; i++) task()
  const times: number[] = []
  for (let i = 0; i < runs; i++) {
    const start = performance.now()
    task()
    times.push(performance.now() - start)
  }
  times.sort((a, b) => a - b)
  return { median: times[Math.floor(times.length / 2)], min: times[0], max: times[times.length - 1] }
}
