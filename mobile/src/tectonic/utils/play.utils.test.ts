import { makeTectonicPuzzle, type TectonicPuzzle } from '@sudoku/core'
import { sampleTectonic } from '@modules/tectonic-generator/wasm.testkit'
import { checkTectonicPlay } from './play.utils'

const made = sampleTectonic(1, 5, 4, 'easy')
const unique = makeTectonicPuzzle(made.layout, made.givens)
const empties = made.givens.flatMap((digit, cell) => (digit === 0 ? [cell] : []))
const noEntries = made.givens.map(() => 0)

// A given that fits its region and clashes with no other digit, yet leaves no solution.
function unsolvable(): TectonicPuzzle {
  for (const cell of empties) {
    for (let digit = 1; digit <= 9; digit++) {
      const givens = made.givens.map((old, n) => (n === cell ? digit : old))
      try {
        const puzzle = makeTectonicPuzzle(made.layout, givens)
        const check = checkTectonicPlay(puzzle, noEntries)
        if (!check.ok && check.block === 'none') return puzzle
      } catch {
        // The digit does not fit the region.
      }
    }
  }
  throw new Error('no fixture')
}

it('starts a unique puzzle at the level of its grade, with its solution and entries', () => {
  const entries = noEntries.map((_x, cell) => (cell === empties[0] ? 1 : 0))
  const check = checkTectonicPlay(unique, entries)
  expect(check).toMatchObject({ ok: true, start: { solution: made.solution, entries, level: made.level } })
})

it('blocks a puzzle with two equal digits in a region', () => {
  const [a, b] = made.layout.regions.find((region) => region.length > 1)!
  const entries = noEntries.map((_x, cell) => (cell === a || cell === b ? 1 : 0))
  const puzzle = makeTectonicPuzzle(made.layout, noEntries)
  expect(checkTectonicPlay(puzzle, entries)).toEqual({ ok: false, block: 'conflict' })
})

it('blocks a puzzle with no empty cell', () => {
  const puzzle = makeTectonicPuzzle(made.layout, made.solution)
  expect(checkTectonicPlay(puzzle, noEntries)).toEqual({ ok: false, block: 'full' })
})

it('reports full for a full grid with a wrong entry so it reaches the check', () => {
  const entries = noEntries.map((_x, cell) => (made.givens[cell] === 0 ? made.solution[cell]! : 0))
  const cell = empties[0]!
  const size = made.layout.regions[made.layout.regionOf[cell]!]!.length
  entries[cell] = (made.solution[cell]! % size) + 1
  expect(checkTectonicPlay(unique, entries)).toEqual({ ok: false, block: 'full' })
})

it('blocks a full grid when two printed digits conflict', () => {
  const [a, b] = made.layout.regions.find((region) => region.length > 1)!
  const givens = made.solution.map((digit, cell) => (cell === a || cell === b ? 1 : digit))
  const puzzle = makeTectonicPuzzle(made.layout, givens)
  expect(checkTectonicPlay(puzzle, noEntries)).toEqual({ ok: false, block: 'conflict' })
})

it('blocks a puzzle with no solution', () => {
  expect(checkTectonicPlay(unsolvable(), noEntries)).toEqual({ ok: false, block: 'none' })
})

it('blocks a puzzle with several solutions', () => {
  const puzzle = makeTectonicPuzzle(made.layout, noEntries)
  expect(checkTectonicPlay(puzzle, noEntries)).toEqual({ ok: false, block: 'several' })
})
