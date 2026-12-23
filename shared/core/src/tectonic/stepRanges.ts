import type { Level } from '../common/level'

/** Hard steps per 100 cells. */
export type StepRange = readonly [low: number, high: number]

/**
 * One row per maximum region size, from 4 to 9. Each range is the 25th to 75th percentile of the puzzles that
 * bench/measureStepRanges.bench.ts made at 8x7, 11x9 and 16x16 together.
 */
const RANGES: Readonly<Record<Exclude<Level, 'easy'>, readonly StepRange[]>> = {
  medium: [
    [7.14, 23.21],
    [17.86, 32.14],
    [7.14, 16.02],
    [3.57, 7.42],
    [1.79, 4.3],
    [1.17, 3.13],
  ],
  // The bench found no Hard puzzle at region size 4, so that row is a copy of the row for 5.
  hard: [
    [28.28, 37.5],
    [28.28, 37.5],
    [13.28, 21.43],
    [7.42, 12.5],
    [4.69, 9.77],
    [3.03, 7.03],
  ],
  expert: [
    [19.64, 32.14],
    [30.36, 50.39],
    [13.13, 23.05],
    [7.03, 12.89],
    [3.91, 8.08],
    [2.34, 6.25],
  ],
}

/** Undefined for easy, and for a maximum region size outside 4 to 9. */
export function stepRange(level: Level, maxRegionSize: number): StepRange | undefined {
  return level === 'easy' ? undefined : RANGES[level][maxRegionSize - 4]
}
