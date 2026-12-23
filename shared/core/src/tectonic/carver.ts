import { LEVELS, type Level } from '../common/level'
import {
  addFacts,
  bitOfFact,
  cellOfFact,
  createBoard,
  markChanged,
  pop,
  setGiven,
  touchCell,
  type Board,
  type Step,
} from './carverBoard'
import { runSharedNeighbours, runSingles, runSubsets } from './carverRules'
import { createTrials, runTrials, type Trials } from './carverTrial'
import type { Layout } from './layout'

export type Carver = {
  /**
   * Removes the given when the techniques up to the level still solve the board. False leaves the board as it was.
   * `needed` is a lower bound of the level of the new board. It is 'easy' when `removed` is false.
   */
  remove(cell: number): { removed: boolean; needed: Level }
  /** Gives the cell its solution digit again. */
  restore(cell: number): void
  givens(): number[]
}

/**
 * The facts of the given of the cell, and every fact whose reason rests on one of them. These are the facts that can
 * become possible again when the given goes.
 */
function dependentFacts(board: Board, cell: number): number[] {
  const { reason, dependents } = board
  const facts: number[] = []
  addFacts(board, cell, facts)
  const found = new Set(facts)
  const add = (fact: number): void => {
    if (!found.has(fact)) {
      found.add(fact)
      facts.push(fact)
    }
  }
  // The list grows while the loop runs.
  for (let k = 0; k < facts.length; k++) {
    const steps: Step[] = dependents[facts[k]!]!
    let kept = 0
    for (const step of steps) {
      let used = false
      for (const conclusion of step.conclusions) {
        if (reason[conclusion] !== step) continue
        used = true
        add(conclusion)
      }
      // A step that is the reason of no fact is dead. It leaves the list.
      if (used) steps[kept++] = step
    }
    steps.length = kept
  }
  return facts
}

/**
 * Applies the easiest rule first, up to the level. `solved` is true when the target has one digit left, and `rank` is
 * the hardest level that it used.
 */
function close(
  board: Board,
  trials: Trials,
  target: number,
  open: readonly number[],
  level: number,
): { solved: boolean; rank: number } {
  let rank = 0
  for (;;) {
    if (runSingles(board, target)) return { solved: true, rank }
    if (level >= 1 && runSharedNeighbours(board)) rank = Math.max(rank, 1)
    else if (level >= 2 && runSubsets(board)) rank = Math.max(rank, 2)
    else if (level >= 3 && runTrials(board, trials, open)) rank = 3
    else return { solved: false, rank }
  }
}

/**
 * Carves a full solution. It gives the answer of `solvableUpTo` for every removal, but it solves again only the part
 * that rested on the removed given.
 *
 * It can stop when it finds the removed digit. The board before the removal is solvable, and no technique loses a
 * deduction when more digits are ruled out. So the level solves the new board exactly when it finds that digit.
 *
 * The solution must be valid for the layout. The function does not check it.
 */
export function createCarver(layout: Layout, solution: readonly number[], level: Level): Carver {
  const board = createBoard(layout, solution)
  const trials = createTrials(solution.length)
  const given = solution.map(() => true)
  const limit = LEVELS.indexOf(level)

  return {
    remove(cell) {
      if (!given[cell]) return { removed: false, needed: 'easy' }
      const { cands, reason } = board
      const facts = dependentFacts(board, cell)
      const previous = facts.map((fact) => reason[fact])
      const cells = [...new Set(facts.map(cellOfFact))]
      for (const fact of facts) cands[cellOfFact(fact)]! |= bitOfFact(fact)
      for (const open of cells) {
        markChanged(board, open)
        touchCell(board, open)
        for (const peer of board.peers[open]!) touchCell(board, peer)
      }

      const { solved, rank } = close(board, trials, cell, cells, limit)
      for (const queue of [board.nakedCells, board.hiddenRegions, board.sharedRegions, board.subsetRegions]) {
        while (pop(queue) !== undefined);
      }

      // The board goes back to every cell solved. A fact that the closure did not reach keeps its old reason, which
      // is still valid: its premises do not rest on the removed given any more.
      facts.forEach((fact, k) => {
        const open = cellOfFact(fact)
        if (solved && (cands[open]! & bitOfFact(fact)) === 0) return
        reason[fact] = previous[k]
        cands[open]! &= ~bitOfFact(fact)
      })
      for (const open of cells) markChanged(board, open)

      if (!solved) return { removed: false, needed: 'easy' }
      given[cell] = false
      return { removed: true, needed: LEVELS[rank]! }
    },
    restore(cell) {
      given[cell] = true
      setGiven(board, cell)
    },
    givens: () => solution.map((digit, cell) => (given[cell] ? digit : 0)),
  }
}
