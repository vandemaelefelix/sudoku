import type { Level } from '@sudoku/core'
import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto'
import { generateTectonic } from '@modules/tectonic-generator'
import hashes from '@modules/tectonic-generator/hashes.json'
import { native } from '@modules/tectonic-generator/native'
import { isMeasuring, measureLog } from './measure.utils'

const SEEDS = 12
const LEVELS: readonly Level[] = ['easy', 'medium', 'hard', 'expert']

/** Rows, columns and maximum region size. */
type Setting = readonly [number, number, number]

/** The preset sizes, then the settings that the sweep of ADR-038 found slow or near a target. */
const SETTINGS: readonly Setting[] = [
  [5, 4, 5],
  [8, 7, 5],
  [11, 9, 5],
  [8, 7, 9],
  [11, 9, 9],
  [8, 8, 4],
  [6, 6, 4],
  [2, 25, 5],
  [16, 16, 9],
  [25, 25, 5],
  [25, 25, 8],
  [25, 25, 9],
  [25, 24, 8],
  [23, 23, 9],
]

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

/** The number of requests of `hashes.json` for which this device gives the fixed puzzle. */
export async function countFixedPuzzles(): Promise<number> {
  let same = 0
  for (const { seed, rows, cols, level, maxRegionSize, sha256 } of hashes) {
    // oxlint-disable-next-line no-await-in-loop -- the generator has one queue.
    const text = await native.generate(seed, rows, cols, level, maxRegionSize)
    // oxlint-disable-next-line no-await-in-loop -- one digest at a time is fast enough for 20.
    if (text !== null && (await digestStringAsync(CryptoDigestAlgorithm.SHA256, text)) === sha256) same++
  }
  return same
}

/**
 * Checks the fixed puzzles of `hashes.json`. Then it times the generation of 12 puzzles for each setting and level.
 * It logs one `[measure]` line for each (QR-12). It runs only in a development build that was bundled with
 * EXPO_PUBLIC_TECTONIC_BENCH=1, so it needs a rebuild and never runs in the production variant. The bundler replaces
 * the variable at build time.
 */
export async function runTectonicBench(): Promise<void> {
  if (!isTectonicBenchOn()) return
  measureLog('QR-12', `tectonic fixed puzzles ${await countFixedPuzzles()}/${hashes.length}`)
  for (const [rows, cols, maxRegionSize] of SETTINGS) {
    for (const level of LEVELS) {
      const times: number[] = []
      let hits = 0
      for (let seed = 1; seed <= SEEDS; seed++) {
        const start = performance.now()
        // oxlint-disable-next-line no-await-in-loop -- the bench times one generation at a time.
        const puzzle = await generateTectonic(seed, rows, cols, level, { maxRegionSize })
        times.push(performance.now() - start)
        if (puzzle.level === level) hits++
      }
      const t = summarise(times, hits)
      measureLog(
        'QR-12',
        `tectonic ${rows}x${cols}/${maxRegionSize} ${level} hit ${t.hits}/${SEEDS} median ${t.median.toFixed(0)} ms p95 ${t.p95.toFixed(0)} ms slowest ${t.slowest.toFixed(0)} ms`,
      )
    }
  }
  measureLog('QR-12', 'tectonic bench done')
}
