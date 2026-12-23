import { expect, test } from 'vitest'
import { generate } from '../src/tectonic/generator'
import { hardStepsPer100 } from '../src/tectonic/grade'

// The source of the table in src/tectonic/stepRanges.ts. One attempt is one candidate, so the table does not change
// what this bench measures. A candidate that misses its level does not count. It takes a long time.
const CANDIDATES = 200
const LEVELS_WITH_A_RANGE = ['medium', 'hard', 'expert'] as const
const SIZES = [
  [8, 7],
  [11, 9],
  [16, 16],
] as const

// The smallest value with at least this share of the sorted values at or below it.
const percentile = (sorted: readonly number[], share: number): number =>
  sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)]!

const row = (name: string, values: number[]): string => {
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a fresh copy
  const sorted = [...values].sort((a, b) => a - b)
  const range = sorted.length === 0 ? '- | -' : [0.25, 0.75].map((s) => percentile(sorted, s).toFixed(2)).join(' | ')
  return `| ${name} | ${sorted.length} | ${range} |`
}

test('25th and 75th percentile of the hard steps per 100 cells', () => {
  const lines = ['| Level | Region | Size | Hits | p25 | p75 |', '| --- | --- | --- | --- | --- | --- |']
  for (const level of LEVELS_WITH_A_RANGE) {
    for (let maxRegionSize = 4; maxRegionSize <= 9; maxRegionSize++) {
      const pooled: number[] = []
      for (const [rows, cols] of SIZES) {
        if (maxRegionSize === 4 && rows * cols > 64) continue
        const values: number[] = []
        for (let seed = 1; seed <= CANDIDATES; seed++) {
          try {
            const puzzle = generate(seed, rows, cols, level, { maxAttempts: 1, maxRegionSize })
            if (puzzle.level === level) values.push(hardStepsPer100(puzzle))
          } catch (error) {
            // One attempt can find no layout, mostly at region size 4. That seed gives no candidate.
            if (!(error instanceof RangeError)) throw error
          }
        }
        pooled.push(...values)
        lines.push(row(`${level} | ${maxRegionSize} | ${rows} x ${cols}`, values))
        console.log(lines.at(-1))
      }
      lines.push(row(`${level} | ${maxRegionSize} | all`, pooled))
    }
  }
  const table = lines.join('\n')
  console.log(`\n${table}\n`)
  expect(lines.length).toBeGreaterThan(2)
}, 7_200_000)
