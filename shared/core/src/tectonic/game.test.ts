import { describe, expect, it } from 'vitest'
import { MAX_MISTAKES } from '../common/constants'
import { createGame, createGameFromPuzzle, erase, isSolved, place, select, toggleNote, undo } from './game'
import { SMALL_GIVENS, SMALL_SOLUTION, smallLayout } from './small.fixture'

const layout = smallLayout()
const fresh = () => createGame({ layout, givens: SMALL_GIVENS, solution: SMALL_SOLUTION })
// Cells 3, 5 and 7 are empty. Their solution digits are 2, 2 and 1.
const on = (cell: number) => select(fresh(), cell)

describe('createGame', () => {
  it('starts with empty entries and notes', () => {
    const game = fresh()
    expect(game).toMatchObject({ selected: null, mistakes: 0, status: 'playing', undoSteps: [] })
    expect(game.entries).toEqual(Array.from({ length: 9 }, () => 0))
  })

  it('throws when a given differs from the solution or the arrays do not fit', () => {
    expect(() => createGame({ layout, givens: [2, 4, 3, 0, 5, 0, 3, 0, 4], solution: SMALL_SOLUTION })).toThrow(
      /differs/,
    )
    expect(() => createGame({ layout, givens: [0], solution: SMALL_SOLUTION })).toThrow(RangeError)
    expect(() => createGame({ layout, givens: SMALL_GIVENS, solution: [...SMALL_SOLUTION.slice(0, 8), 5] })).toThrow(
      /outside/,
    )
  })

  it('throws when the solution breaks a rule', () => {
    // Cells 2 and 5 touch and hold 3 in two regions.
    expect(() =>
      createGame({ layout, givens: Array.from({ length: 9 }, () => 0), solution: [1, 2, 3, 4, 5, 3, 1, 2, 4] }),
    ).toThrow(/breaks/)
  })

  it('finds the solution of a puzzle, and rejects a puzzle without one solution', () => {
    expect(createGameFromPuzzle(layout, SMALL_GIVENS).solution).toEqual(SMALL_SOLUTION)
    expect(() =>
      createGameFromPuzzle(
        layout,
        Array.from({ length: 9 }, () => 0),
      ),
    ).toThrow(/several/)
    expect(() => createGameFromPuzzle(layout, [1, 0, 0, 0, 1, 0, 0, 0, 0])).toThrow(/no solutions/)
  })
})

describe('place', () => {
  it('puts a correct digit in the selected cell', () => {
    const game = place(on(3), 2)
    expect(game.entries[3]).toBe(2)
    expect(game.mistakes).toBe(0)
  })

  it('counts a digit that differs from the solution as a mistake', () => {
    const game = place(on(3), 4)
    expect(game.entries[3]).toBe(4)
    expect(game.mistakes).toBe(1)
  })

  it('loses on the last allowed mistake and then ignores moves', () => {
    let game = on(3)
    for (let k = 0; k < MAX_MISTAKES; k++) game = place(game, k % 2 === 0 ? 4 : 3)
    expect(game.status).toBe('lost')
    expect(place(game, 2)).toBe(game)
  })

  it('wins on the last correct digit', () => {
    let game = fresh()
    for (const [cell, digit] of [
      [3, 2],
      [5, 2],
      [7, 1],
    ] as const)
      game = place(select(game, cell), digit)
    expect(game.status).toBe('won')
    expect(isSolved(game)).toBe(true)
  })

  it('empties the cell when the same digit goes in again', () => {
    expect(place(place(on(3), 2), 2).entries[3]).toBe(0)
  })

  it('ignores a digit above the region size, a given cell and no selection', () => {
    const game = on(7)
    expect(place(game, 5)).toBe(game)
    expect(place(select(game, 0), 2)).toMatchObject({ entries: game.entries })
    const unselected = fresh()
    expect(place(unselected, 2)).toBe(unselected)
  })

  it('removes the digit from the notes of the touching cells and the region, not of others', () => {
    let game = toggleNote(on(7), 2)
    game = toggleNote(select(game, 5), 2)
    game = place(select(game, 3), 2)
    // Cell 7 touches cell 3 on the diagonal. Cell 5 is two columns away and in the other region.
    expect(game.notes[7]).toEqual([])
    expect(game.notes[5]).toEqual([2])
  })
})

describe('toggleNote', () => {
  it('adds notes in order and removes a note that is there', () => {
    let game = on(3)
    game = toggleNote(toggleNote(game, 4), 1)
    expect(game.notes[3]).toEqual([1, 4])
    expect(toggleNote(game, 4).notes[3]).toEqual([1])
  })

  it('offers 1 up to the size of the region only (TF-19)', () => {
    const game = on(7)
    expect(toggleNote(game, 5)).toBe(game)
    expect(toggleNote(game, 4).notes[7]).toEqual([4])
  })

  it('does nothing on a cell with an entry', () => {
    const game = place(on(3), 2)
    expect(toggleNote(game, 1)).toBe(game)
  })
})

describe('erase and undo', () => {
  it('erases the entry and the notes of the selected cell', () => {
    const game = erase(toggleNote(on(3), 1))
    expect(game.notes[3]).toEqual([])
    expect(erase(game)).toBe(game)
    expect(erase(place(on(3), 2)).entries[3]).toBe(0)
  })

  it('undoes the last edit and keeps the mistakes', () => {
    const wrong = place(on(3), 4)
    const back = undo(wrong)
    expect(back.entries[3]).toBe(0)
    expect(back.mistakes).toBe(1)
    expect(undo(fresh())).toEqual(fresh())
  })

  it('does not undo after the game is lost', () => {
    let game = on(3)
    for (let k = 0; k < MAX_MISTAKES; k++) game = place(game, k % 2 === 0 ? 4 : 3)
    expect(undo(game)).toBe(game)
  })

  it('keeps at most 100 undo steps', () => {
    let game = on(3)
    for (let k = 0; k < 150; k++) game = toggleNote(game, (k % 2) + 1)
    expect(game.undoSteps).toHaveLength(100)
  })
})

describe('select', () => {
  it('throws for a cell outside the grid', () => {
    expect(() => select(fresh(), 9)).toThrow(RangeError)
    expect(select(fresh(), null).selected).toBeNull()
  })
})
