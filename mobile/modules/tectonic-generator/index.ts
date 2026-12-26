import {
  defaultTectonicMaxRegionSize,
  makeTectonicLayout,
  type TectonicGeneratedPuzzle,
  type TectonicGenerateOptions,
} from '@sudoku/core'
import { native } from './native'

type Level = TectonicGeneratedPuzzle['level']

/** The index of a level is its number in the Rust code. */
const LEVELS: readonly Level[] = ['easy', 'medium', 'hard', 'expert']

const MAX_SEED = 0x7fffffff

type PuzzleJson = {
  level: number
  hardSteps: number
  regionOf: number[]
  givens: number[]
  solution: number[]
}

/** The native side takes 32-bit integers and would cut off anything else. */
const isWhole = (value: number): boolean => Number.isInteger(value) && value >= 0 && value <= MAX_SEED

/**
 * The puzzle for a seed, a size, a level and a maximum region size. The same input gives the same puzzle on every
 * device. It has one solution, but `level` can differ from the request. Rejects with a RangeError for a seed outside
 * 0 to 2147483647, rows or columns outside 2 to 50, or a maximum region size outside 4 to 9 (from 5 over 64 cells).
 */
export async function generateTectonic(
  seed: number,
  rows: number,
  cols: number,
  level: Level,
  { maxRegionSize = defaultTectonicMaxRegionSize(rows, cols) }: TectonicGenerateOptions = {},
): Promise<TectonicGeneratedPuzzle & { hardSteps: number }> {
  const refused = () =>
    new RangeError(`No Tectonic puzzle for ${seed}, ${rows} x ${cols}, ${level}, region size ${maxRegionSize}`)
  const wanted = LEVELS.indexOf(level)
  if (wanted < 0 || ![seed, rows, cols, maxRegionSize].every(isWhole)) throw refused()
  const text = await native.generate(seed, rows, cols, wanted, maxRegionSize)
  if (text === null) throw refused()
  const puzzle = JSON.parse(text) as PuzzleJson
  return {
    seed,
    rows,
    cols,
    maxRegionSize,
    requested: level,
    level: LEVELS[puzzle.level]!,
    hardSteps: puzzle.hardSteps,
    layout: makeTectonicLayout(rows, cols, puzzle.regionOf),
    givens: puzzle.givens,
    solution: puzzle.solution,
  }
}
