import { expect, test } from 'vitest'
import { LEVELS } from '../src/common/level'
import { generate } from '../src/tectonic/generator'
import { hardStepsPer100 } from '../src/tectonic/grade'
import { defaultMaxRegionSize, isAllowedPair, TECTONIC_SIZES } from '../src/tectonic/sizes'
import { stepRange } from '../src/tectonic/stepRanges'

// TF-36: the app generates at the tap. This bench prints the times, the level hits and the range hits for the quality
// record. It sets no bar: Node on a desktop gives no number for a phone. It also times the levels that are not offered.
// Large grids get few seeds, so that the run stays short. 25 x 25 with region size 5 is a known slow case
// (ADR-036, amendment 2026-12-23) and is not here.
const PRESET_SEEDS = 12

type Case = { rows: number; cols: number; region: number; seeds: number }

const CASES: readonly Case[] = [
  ...TECTONIC_SIZES.map(({ rows, cols }) => ({
    rows,
    cols,
    region: defaultMaxRegionSize(rows, cols),
    seeds: PRESET_SEEDS,
  })),
  { rows: 16, cols: 16, region: 6, seeds: 5 },
  { rows: 16, cols: 16, region: 9, seeds: 5 },
  { rows: 25, cols: 25, region: 6, seeds: 5 },
  { rows: 25, cols: 25, region: 9, seeds: 5 },
  { rows: 50, cols: 50, region: 6, seeds: 1 },
]

const ms = (value: number): string => `${value.toFixed(0)} ms`

test('time, level hits and range hits per size, region size and level', () => {
  console.log(
    '| Size | Region | Level | Offered | Seeds | Level hits | Range hits | Median | Slowest |\n' +
      '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  )
  for (const { rows, cols, region, seeds } of CASES) {
    for (const level of LEVELS) {
      const range = stepRange(level, region)
      const times: number[] = []
      let hits = 0
      let inRange = 0
      for (let seed = 1; seed <= seeds; seed++) {
        const start = performance.now()
        const puzzle = generate(seed, rows, cols, level, { maxRegionSize: region })
        times.push(performance.now() - start)
        if (puzzle.level !== level) continue
        hits++
        if (range === undefined) continue
        const steps = hardStepsPer100(puzzle)
        if (steps >= range[0] && steps <= range[1]) inRange++
      }
      expect(times).toHaveLength(seeds)
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts the fresh array of this case
      const sorted = times.sort((a, b) => a - b)
      const middle = (sorted[Math.floor((seeds - 1) / 2)]! + sorted[Math.ceil((seeds - 1) / 2)]!) / 2
      const offered = isAllowedPair(rows, cols, level) ? 'yes' : 'no'
      // One line per case as it ends, so that a slow case shows.
      console.log(
        `| ${rows} x ${cols} | ${region} | ${level} | ${offered} | ${seeds} | ${hits}/${seeds} | ${range === undefined ? '-' : `${inRange}/${hits}`} | ${ms(middle)} | ${ms(sorted.at(-1)!)} |`,
      )
    }
  }
}, 900_000)
