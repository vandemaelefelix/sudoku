import { describe, expect, it } from 'vitest'
import { createGame as createSudokuGame } from '../sudoku/game/createGame'
import { SAMPLE_GIVENS, SAMPLE_SOLUTION } from '../sudoku/game/samplePuzzle'
import { fromSavedGame, toSavedGame } from '../sudoku/game/savedGame'
import { createGame, select } from './game'
import { makeLayout } from './layout'
import { fromTectonicSavedGame, TECTONIC_SAVED_GAME_VERSION, toTectonicSavedGame } from './savedGame'

// One region of two cells in a 1 by 2 grid. It takes the digits 1 and 2.
const layout = makeLayout(1, 2, [0, 0])
const start = createGame({ layout, givens: [1, 0], solution: [1, 2] })
const fresh = { ...start, playedMs: 0, hintsUsed: 0 }
const roundTrip = (value: unknown): unknown => JSON.parse(JSON.stringify(value))

describe('the Tectonic saved game', () => {
  it('converts a game with its time and hints to a plain object and back', () => {
    const played = { ...select(start, 1), mistakes: 1, playedMs: 4_000, hintsUsed: 1 }
    expect(fromTectonicSavedGame(roundTrip(toTectonicSavedGame(played)))).toEqual(played)
  })

  it('names the game and the version', () => {
    expect(toTectonicSavedGame(fresh)).toMatchObject({ game: 'tectonic', version: TECTONIC_SAVED_GAME_VERSION })
  })

  it('rejects a Sudoku saved game', () => {
    const sudoku = toSavedGame(createSudokuGame({ givens: SAMPLE_GIVENS, solution: SAMPLE_SOLUTION }))
    expect(() => fromTectonicSavedGame(roundTrip(sudoku))).toThrow(RangeError)
  })

  it('makes the Sudoku decoder reject a Tectonic saved game', () => {
    expect(() => fromSavedGame(roundTrip(toTectonicSavedGame(fresh)))).toThrow(/tectonic/)
  })

  it('rejects a saved game with a wrong cell count', () => {
    expect(() => fromTectonicSavedGame({ ...toTectonicSavedGame(fresh), entries: [0] })).toThrow(RangeError)
  })
})
