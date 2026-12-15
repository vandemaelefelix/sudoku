import fixture from './grade.fixture.json'
import { layoutFromRegions } from './layout'
import type { Level } from '../common/level'

type Raw = {
  name: string
  rows: number
  cols: number
  regions: [number, number][][]
  givens: [number, number, number][]
  level: Level
  solvableByTechnique: boolean
}

// grade.fixture.json comes from the Python grader of the research repository (commit 9b5b2b7): generate(rows, cols,
// difficulty, seed=seed) for 5x4, 8x7 and 11x9 at each level, plus puzzles with givens removed until no technique
// solves them. `level` is rate(puzzle).difficulty and `solvableByTechnique` is rate(puzzle).guess_free.
export const cases = (fixture as unknown as Raw[]).map((item) => {
  const givens = Array.from({ length: item.rows * item.cols }, () => 0)
  for (const [row, col, digit] of item.givens) givens[row * item.cols + col] = digit
  return {
    name: item.name,
    layout: layoutFromRegions(item.rows, item.cols, item.regions),
    givens,
    level: item.level,
    solvableByTechnique: item.solvableByTechnique,
  }
})
