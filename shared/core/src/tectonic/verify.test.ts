import { describe, expect, it } from 'vitest'
import { generate } from './generator'
import { makePuzzle } from './layout'
import { verifyTectonic } from './verify'

const made = generate(1, 5, 4, 'easy')
const puzzle = makePuzzle(made.layout, made.givens)
const emptyGivens = makePuzzle(
  made.layout,
  made.solution.map(() => 0),
)
const entriesOf = (digits: readonly number[]) => digits.map((digit, cell) => (made.givens[cell] === 0 ? digit : 0))
const open = made.givens.flatMap((digit, cell) => (digit === 0 ? [cell] : []))

function otherDigit(cell: number): number {
  const size = made.layout.regions[made.layout.regionOf[cell]!]!.length
  return (made.solution[cell]! % size) + 1
}

describe('verifyTectonic', () => {
  it('says solved for the givens and the right entries', () => {
    expect(verifyTectonic(puzzle, entriesOf(made.solution))).toEqual({ status: 'solved' })
  })

  it('says solved for a full grid without a given, as a page read as all handwritten', () => {
    expect(verifyTectonic(emptyGivens, made.solution)).toEqual({ status: 'solved' })
  })

  it('hints the solution digit of a wrong entry, and only of that entry', () => {
    const cell = open[0]!
    const entries = entriesOf(made.solution)
    entries[cell] = otherDigit(cell)
    expect(verifyTectonic(puzzle, entries)).toEqual({
      status: 'wrong',
      hints: { [cell]: made.solution[cell] },
    })
  })

  it('hints both cells of two swapped entries in a region', () => {
    const pair = made.layout.regions
      .map((cells) => cells.filter((cell) => made.givens[cell] === 0))
      .find((cells) => cells.length >= 2)
    expect(pair).toBeDefined()
    const [a, b] = pair!
    const entries = entriesOf(made.solution)
    entries[a!] = made.solution[b!]!
    entries[b!] = made.solution[a!]!
    expect(verifyTectonic(puzzle, entries)).toEqual({
      status: 'wrong',
      hints: { [a!]: made.solution[a!], [b!]: made.solution[b!] },
    })
  })

  it('marks the cells that break a rule when the givens have no unique solution', () => {
    const [a, b] = made.layout.regions.find((region) => region.length > 1)!
    const grid = [...made.solution]
    grid[a!] = grid[b!]!
    expect(verifyTectonic(emptyGivens, grid)).toEqual({
      status: 'clash',
      cells: expect.arrayContaining([a!, b!]),
    })
  })

  it('throws a RangeError for a grid with an empty cell', () => {
    const entries = entriesOf(made.solution)
    entries[open[0]!] = 0
    expect(() => verifyTectonic(puzzle, entries)).toThrow(RangeError)
  })

  it('throws a RangeError for entries of the wrong length', () => {
    expect(() => verifyTectonic(puzzle, [])).toThrow(RangeError)
  })
})
