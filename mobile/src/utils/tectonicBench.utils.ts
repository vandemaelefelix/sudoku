import { TECTONIC_SIZES, isTectonicPairAllowed, type Level } from '@sudoku/core'
import { generateTectonic } from '@modules/tectonic-generator'
import { isMeasuring, measureLog } from './measure.utils'

const SEEDS = 12
const LEVELS: readonly Level[] = ['easy', 'medium', 'hard', 'expert']

export type PairTiming = {
  hits: number
  median: number
  p95: number
  slowest: number
}

function percentile(sorted: readonly number[], share: number): number {
  return sorted[Math.min(sorted.length - 1, Math.ceil(share * sorted.length) - 1)]!
}

export function summarise(times: readonly number[], hits: number): PairTiming {
  const sorted = [...times].sort((a, b) => a - b)
  return { hits, median: percentile(sorted, 0.5), p95: percentile(sorted, 0.95), slowest: sorted.at(-1)! }
}

/** True when the bundle has EXPO_PUBLIC_TECTONIC_BENCH=1 in the development variant. */
export function isTectonicBenchOn(): boolean {
  return process.env.EXPO_PUBLIC_TECTONIC_BENCH === '1' && isMeasuring()
}

/**
 * Times the generation of 12 puzzles for each size and level, and logs one `[measure]` line for each pair (QR-12).
 * It runs only in a development build that was bundled with EXPO_PUBLIC_TECTONIC_BENCH=1, so it needs a rebuild
 * and never runs in the production variant. The bundler replaces the variable at build time.
 */
export async function runTectonicBench(): Promise<void> {
  if (!isTectonicBenchOn()) return
  for (const { rows, cols } of TECTONIC_SIZES) {
    for (const level of LEVELS) {
      const times: number[] = []
      let hits = 0
      for (let seed = 1; seed <= SEEDS; seed++) {
        const start = performance.now()
        // oxlint-disable-next-line no-await-in-loop -- the bench times one generation at a time.
        const puzzle = await generateTectonic(seed, rows, cols, level)
        times.push(performance.now() - start)
        if (puzzle.level === level) hits++
      }
      const t = summarise(times, hits)
      const offered = isTectonicPairAllowed(rows, cols, level) ? 'offered' : 'not offered'
      measureLog(
        'QR-12',
        `tectonic ${rows}x${cols} ${level} ${offered} hit ${t.hits}/${SEEDS} median ${t.median.toFixed(0)} ms p95 ${t.p95.toFixed(0)} ms slowest ${t.slowest.toFixed(0)} ms`,
      )
    }
  }
  measureLog('QR-12', 'tectonic bench done')
}
