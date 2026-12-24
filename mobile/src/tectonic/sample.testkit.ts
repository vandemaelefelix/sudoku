import { createTectonicGame, type TectonicSession } from '@sudoku/core'
import { sampleTectonic } from '@modules/tectonic-generator/wasm.testkit'

/** A generated 5 x 4 puzzle of a fixed seed, with no time played. */
export function sampleSession(seed = 1): TectonicSession {
  return { ...createTectonicGame(sampleTectonic(seed, 5, 4, 'easy')), playedMs: 0, hintsUsed: 0 }
}

/** The first empty cell, and a digit that is not its solution but fits its region size. */
export function wrongMove(session: TectonicSession): { cell: number; digit: number } {
  const cell = session.givens.findIndex((given) => given === 0)
  const digit = session.solution[cell] === 1 ? 2 : 1
  return { cell, digit }
}

/** The first empty cell and its solution digit. */
export function rightMove(session: TectonicSession): { cell: number; digit: number } {
  const cell = session.givens.findIndex((given) => given === 0)
  return { cell, digit: session.solution[cell]! }
}
