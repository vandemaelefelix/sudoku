import { findTectonicConflicts, gradeTectonic, solveTectonic, type Level, type TectonicPuzzle } from '@sudoku/core'

/** Why a scan cannot start. none and several: the number of solutions of the givens. full: no cell is empty, so there is nothing to play. */
export type TectonicPlayBlock = 'conflict' | 'none' | 'several' | 'full'

/** The scan as the game starts it: the givens, their one solution, the digits of the player and the level of the grade. */
export type TectonicScannedStart = {
  puzzle: TectonicPuzzle
  solution: readonly number[]
  entries: readonly number[]
  level: Level
}

export type TectonicPlayCheck = { ok: true; start: TectonicScannedStart } | { ok: false; block: TectonicPlayBlock }

/**
 * The play gate of a corrected Tectonic scan (TF-51). Only the givens go to the solver: a wrong entry loads as a wrong entry.
 * The gate runs the solver here and not on the correction screen, which checks sizes only (TF-50).
 * A puzzle that no technique solves grades as expert (TF-52, ADR-036).
 */
export function checkTectonicPlay(puzzle: TectonicPuzzle, entries: readonly number[]): TectonicPlayCheck {
  const board = puzzle.givens.map((digit, cell) => digit || entries[cell] || 0)
  if (findTectonicConflicts(puzzle.layout, puzzle.givens).length > 0) return { ok: false, block: 'conflict' }
  if (board.every((digit) => digit !== 0)) return { ok: false, block: 'full' }
  if (findTectonicConflicts(puzzle.layout, board).length > 0) return { ok: false, block: 'conflict' }
  const solved = solveTectonic(puzzle)
  if (solved.count === 0) return { ok: false, block: 'none' }
  if (solved.count > 1) return { ok: false, block: 'several' }
  const { level } = gradeTectonic(puzzle)
  return { ok: true, start: { puzzle, solution: solved.solution!, entries: [...entries], level } }
}
