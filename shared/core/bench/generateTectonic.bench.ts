import { expect, test } from 'vitest'
import type { Level } from '../src/common/level'
import { generate } from '../src/tectonic/generator'
import { isAllowedPair, TECTONIC_SIZES } from '../src/tectonic/sizes'

// TF-36: the app generates at the tap. This bench prints the times per size and level for the quality record.
// It sets no bar: Node on a desktop gives no number for a phone. It also times the levels that are not offered.
const SEEDS = 12
const LEVELS_TO_TIME: readonly Level[] = ['easy', 'medium', 'hard', 'expert']
// Sizes that the app does not offer. They show how the generator scales (ADR-036), with fewer seeds.
const LARGE_SIZES = [20, 30, 50].map((side) => ({ rows: side, cols: side }))
const LARGE_SEEDS = 3

const ms = (value: number): string => `${value.toFixed(0)} ms`

function percentile(sorted: readonly number[], share: number): number {
  return sorted[Math.min(sorted.length - 1, Math.ceil(share * sorted.length) - 1)]!
}

test('one generated puzzle per size and level, time for each seed', () => {
  const lines = [
    '| Size | Level | Offered | Seeds | Hit | Median | p90 | p95 | Slowest |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ]
  for (const { rows, cols } of [...TECTONIC_SIZES, ...LARGE_SIZES]) {
    const seeds = rows * cols > 99 ? LARGE_SEEDS : SEEDS
    for (const level of LEVELS_TO_TIME) {
      const times: number[] = []
      let hits = 0
      for (let seed = 1; seed <= seeds; seed++) {
        const start = performance.now()
        const puzzle = generate(seed, rows, cols, level)
        times.push(performance.now() - start)
        if (puzzle.level === level) hits++
      }
      expect(times).toHaveLength(seeds)
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts the fresh array of this size and level
      const sorted = times.sort((a, b) => a - b)
      lines.push(
        `| ${rows} x ${cols} | ${level} | ${isAllowedPair(rows, cols, level) ? 'yes' : 'no'} | ${seeds} | ${hits}/${seeds} | ${ms(percentile(sorted, 0.5))} | ${ms(percentile(sorted, 0.9))} | ${ms(percentile(sorted, 0.95))} | ${ms(sorted.at(-1)!)} |`,
      )
    }
  }
  console.log(`\n${lines.join('\n')}\n`)
}, 900_000)
