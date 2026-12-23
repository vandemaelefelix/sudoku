import { LEVELS, type Level } from '../common/level'
import type { Puzzle } from './layout'
import {
  applyStep,
  copyState,
  isFull,
  nextStep,
  propagate,
  stateFromBoard,
  TECHNIQUE_LEVEL,
  TECHNIQUE_ORDER,
  type State,
  type TechniqueId,
} from './techniques'

export type Grade = {
  readonly level: Level
  /** False when the six techniques do not finish the puzzle. The level is then expert (ADR-036). */
  readonly solvableByTechnique: boolean
}

const rank = (level: Level): number => LEVELS.indexOf(level)

/**
 * Solves the state like a person: the singles in bulk, then the easiest other step, until it ends.
 * Returns the hardest level that it needed, the steps that were not a single and whether the board is full at the end.
 * `skip` lists techniques that it may not use.
 */
export function solveByTechnique(
  start: State,
  skip: readonly TechniqueId[] = [],
): { level: Level; complete: boolean; hardSteps: number } {
  const state = copyState(start)
  let level: Level = 'easy'
  let hardSteps = 0
  for (;;) {
    if (!propagate(state)) return { level, complete: false, hardSteps }
    if (isFull(state)) return { level, complete: true, hardSteps }
    const step = nextStep(state, ['nakedSingle', 'hiddenSingle', ...skip])
    if (step === null || !applyStep(state, step)) return { level, complete: false, hardSteps }
    hardSteps++
    if (rank(TECHNIQUE_LEVEL[step.technique]) > rank(level)) level = TECHNIQUE_LEVEL[step.technique]
  }
}

/** The level of a puzzle is the level of its hardest technique. A puzzle that no technique solves is expert. */
export function gradePuzzle(puzzle: Puzzle): Grade {
  const state = stateFromBoard(puzzle.layout, puzzle.givens)
  const result = state === null ? null : solveByTechnique(state)
  if (result?.complete) return { level: result.level, solvableByTechnique: true }
  return { level: 'expert', solvableByTechnique: false }
}

/** Steps that are not a naked or hidden single, per 100 cells. */
export function hardStepsPer100(puzzle: Puzzle): number {
  const state = stateFromBoard(puzzle.layout, puzzle.givens)
  return state === null ? 0 : (solveByTechnique(state).hardSteps * 100) / puzzle.givens.length
}

/** True when the techniques of `level` and the levels below it solve the puzzle. A sound solve proves a unique solution. */
export function solvableUpTo(puzzle: Puzzle, level: Level): boolean {
  const state = stateFromBoard(puzzle.layout, puzzle.givens)
  if (state === null) return false
  const tooHard = TECHNIQUE_ORDER.filter((technique) => rank(TECHNIQUE_LEVEL[technique]) > rank(level))
  return solveByTechnique(state, tooHard).complete
}
