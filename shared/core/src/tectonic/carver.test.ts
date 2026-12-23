import { describe, expect, test } from 'vitest'
import { LEVELS, type Level } from '../common/level'
import { createRandom, shuffled, type Random } from '../common/random'
import { createCarver, type Carver } from './carver'
import { createBoard, factOf, touchRegion } from './carverBoard'
import { runSubsets } from './carverRules'
import { randomFilledLayout } from './generator'
import { solvableUpTo } from './grade'
import { makeLayout, type Layout } from './layout'

// The oracle solves the whole board again after each removal. It defines the right answer.
const wholeBoardCheck = (layout: Layout, givens: number[], level: Level, order: readonly number[]) =>
  order.map((cell) => {
    const kept = givens[cell]!
    if (kept === 0) return false
    givens[cell] = 0
    if (solvableUpTo({ layout, givens }, level)) return true
    givens[cell] = kept
    return false
  })

const built = (rows: number, cols: number, maxSize: number, random: Random) => {
  // The budget of the generator: MAX_ATTEMPTS attempts of 20 tries each.
  for (let tries = 0; tries < 600; tries++) {
    const result = randomFilledLayout(rows, cols, random, maxSize)
    if (result !== null) return result
  }
  throw new Error(`No ${rows} x ${cols} layout with regions of ${maxSize}`)
}

const removeAll = (carver: Carver, order: readonly number[]) => order.map((cell) => carver.remove(cell).removed)

const cellsOf = (rows: number, cols: number) => Array.from({ length: rows * cols }, (_, cell) => cell)

const ALL_SIZES = [4, 5, 6, 7, 8, 9]
// Regions of 4 are not allowed over 64 cells.
const LARGE_GRID_SIZES = [5, 6, 7, 8, 9]

const GRIDS = [
  { rows: 5, cols: 4, regionSizes: ALL_SIZES, seeds: 5 },
  { rows: 8, cols: 7, regionSizes: ALL_SIZES, seeds: 5 },
  { rows: 11, cols: 9, regionSizes: LARGE_GRID_SIZES, seeds: 5 },
  { rows: 16, cols: 16, regionSizes: LARGE_GRID_SIZES, seeds: 1 },
]

describe('the carver gives the answer of the whole-board check for every removal', () => {
  for (const { rows, cols, regionSizes, seeds } of GRIDS) {
    test.each(LEVELS)(
      `${rows} x ${cols}, %s`,
      (level) => {
        for (const maxSize of regionSizes) {
          for (let seed = 1; seed <= seeds; seed++) {
            const random = createRandom(seed)
            const { layout, solution } = built(rows, cols, maxSize, random)
            const order = shuffled(cellsOf(rows, cols), random)
            const givens = [...solution]
            const carver = createCarver(layout, solution, level)

            const name = `region size ${maxSize}, seed ${seed}`
            const want = wholeBoardCheck(layout, givens, level, order)
            expect({ name, removed: removeAll(carver, order) }).toEqual({ name, removed: want })
            expect({ name, givens: carver.givens() }).toEqual({ name, givens })
          }
        }
      },
      120_000,
    )
  }
})

describe('restore', () => {
  test.each(LEVELS)(
    'a 5 x 5 patch comes back and goes again in a new order, %s',
    (level) => {
      for (const [rows, cols, maxSize] of [
        [8, 7, 5],
        [11, 9, 6],
      ] as const) {
        for (let seed = 1; seed <= 5; seed++) {
          const random = createRandom(seed)
          const { layout, solution } = built(rows, cols, maxSize, random)
          const carver = createCarver(layout, solution, level)
          removeAll(carver, shuffled(cellsOf(rows, cols), random))
          const givens = carver.givens()

          for (let round = 0; round < 20; round++) {
            const top = Math.floor(random() * (rows - 4))
            const left = Math.floor(random() * (cols - 4))
            const patch = cellsOf(5, 5).map((k) => (top + Math.floor(k / 5)) * cols + left + (k % 5))
            for (const cell of patch) {
              carver.restore(cell)
              givens[cell] = solution[cell]!
            }
            const order = shuffled(patch, random)

            const name = `${rows} x ${cols}, seed ${seed}, round ${round}`
            const want = wholeBoardCheck(layout, givens, level, order)
            expect({ name, removed: removeAll(carver, order) }).toEqual({ name, removed: want })
            expect({ name, givens: carver.givens() }).toEqual({ name, givens })
          }
        }
      }
    },
    120_000,
  )
})

describe('needed', () => {
  test.each(LEVELS)(
    'the levels below it do not solve the board after the removal, %s',
    (level) => {
      let hardest = 0
      const solvedBelow: string[] = []
      for (let seed = 1; seed <= 20; seed++) {
        const random = createRandom(seed)
        const { layout, solution } = built(8, 7, 5, random)
        const carver = createCarver(layout, solution, level)
        for (const cell of shuffled(cellsOf(8, 7), random)) {
          const { removed, needed } = carver.remove(cell)
          const rank = LEVELS.indexOf(needed)
          expect(rank).toBeLessThanOrEqual(removed ? LEVELS.indexOf(level) : 0)
          hardest = Math.max(hardest, rank)
          if (rank > 0 && solvableUpTo({ layout, givens: carver.givens() }, LEVELS[rank - 1]!)) {
            solvedBelow.push(`seed ${seed}, cell ${cell}`)
          }
        }
      }
      expect(solvedBelow).toEqual([])
      expect(hardest).toBe(LEVELS.indexOf(level))
    },
    60_000,
  )

  test('a removed cell is not removed twice', () => {
    const random = createRandom(1)
    const { layout, solution } = built(5, 4, 5, random)
    const carver = createCarver(layout, solution, 'easy')
    expect(carver.remove(0).removed).toBe(true)
    expect(carver.remove(0)).toEqual({ removed: false, needed: 'easy' })
  })
})

// The differential test almost never meets a hidden subset that matters, so its premises have their own test.
test('a hidden subset rests on the cells that cannot hold its digits', () => {
  const cells = cellsOf(1, 7)
  const layout = makeLayout(
    1,
    7,
    Array.from({ length: 7 }, () => 0),
  )
  const board = createBoard(
    layout,
    cells.map((cell) => cell + 1),
  )
  const others = cells.slice(2)
  board.cands.splice(0, 7, ...cells.map((cell) => (others.includes(cell) ? 0b1111100 : 0b1111111)))
  touchRegion(board, 0)

  expect(runSubsets(board)).toBe(true)

  expect(board.cands).toEqual([0b11, 0b11, ...others.map(() => 0b1111100)])
  expect(board.reason[factOf(0, 0b100)]!.premises).toEqual(others.flatMap((cell) => [factOf(cell, 1), factOf(cell, 2)]))
})
