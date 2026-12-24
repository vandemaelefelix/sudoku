/**
 * The Rust generator and the TypeScript core each hold the rules. These tests are the guard against two rule sets that
 * drift apart.
 */
import {
  gradeTectonic,
  makeTectonicLayout,
  makeTectonicPuzzle,
  solveTectonic,
  solveTectonicByTechnique,
  tectonicStateFromBoard,
} from '@sudoku/core'
import { createHash } from 'node:crypto'
import hashes from '@modules/tectonic-generator/hashes.json'
import { loadGenerator } from '@modules/tectonic-generator/wasm.testkit'

const generate = loadGenerator()
const LEVELS = ['easy', 'medium', 'hard', 'expert'] as const

/** Rows, columns and maximum region size. */
const SETTINGS = [
  [2, 2, 4],
  [5, 4, 5],
  [5, 5, 4],
  [8, 7, 5],
  [8, 8, 7],
  [11, 9, 5],
  [11, 9, 9],
  [16, 16, 6],
  [2, 25, 8],
  [25, 25, 5],
] as const

/** Few of the large grids, and two of 25 x 25: the exhaustive solver of the TypeScript takes 20 s for one of those. */
const requests = Array.from({ length: 500 }, (_, index) => {
  let setting: (typeof SETTINGS)[number] = SETTINGS[index % 7]!
  if (index % 25 === 24) setting = SETTINGS[7 + (Math.floor(index / 25) % 2)]!
  if (index === 99 || index === 398) setting = SETTINGS[9]
  return { seed: index, setting, level: index % 4 }
})

it('grades and solves 500 puzzles as the TypeScript does', () => {
  for (const { seed, setting, level } of requests) {
    const [rows, cols, maxRegionSize] = setting
    const made = JSON.parse(generate(seed, rows, cols, level, maxRegionSize)!) as {
      level: number
      hardSteps: number
      regionOf: number[]
      givens: number[]
      solution: number[]
    }
    const name = `seed ${seed}, ${rows} x ${cols}, region size ${maxRegionSize}, level ${level}`
    const layout = makeTectonicLayout(rows, cols, made.regionOf)
    const puzzle = makeTectonicPuzzle(layout, made.givens)
    expect([name, gradeTectonic(puzzle).level]).toEqual([name, LEVELS[made.level]])
    expect([name, solveTectonic(puzzle)]).toEqual([name, { count: 1, solution: made.solution }])
    const solved = solveTectonicByTechnique(tectonicStateFromBoard(layout, made.givens)!)
    expect([name, solved.complete, solved.hardSteps]).toEqual([name, true, made.hardSteps])
  }
}, 300_000)

it.each(hashes)(
  'gives the fixed puzzle for seed $seed at $rows x $cols, level $level',
  ({ seed, rows, cols, level, maxRegionSize, sha256 }) => {
    const text = generate(seed, rows, cols, level, maxRegionSize)!
    expect(createHash('sha256').update(text).digest('hex')).toBe(sha256)
  },
)
