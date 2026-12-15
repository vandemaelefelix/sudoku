import { describe, expect, it } from 'vitest'
import { ungradedPuzzle } from './testKit'
import { LEVELS } from '../../common/level'
import { createRandom } from '../../common/random'
import { computeCandidates } from './candidates'
import { PEERS, UNITS } from '../units'
import { bitOf } from './masks'
import { nextSteps } from './nextSteps'
import { TECHNIQUE_ORDER } from './order'
import { expectWellFormed } from './stepChecks'
import type { Candidates } from './types'

const STATES_PER_SOLUTION = 100

type State = { board: number[]; candidates: Candidates; solution: readonly number[] }

/**
 * A superset of the solution. Some cells hold their digit, and their peers lose it. Each other cell
 * loses random extra digits, but never its solution digit. Such a position has more candidates
 * than a solve leaves, and it shows each technique often.
 */
function fuzzState(solution: readonly number[], random: () => number): State {
  const given = 0.2 + random() * 0.6
  const drop = random() * 0.7
  const board = solution.map((digit) => (random() < given ? digit : 0))
  const candidates = new Uint16Array(81)
  for (let cell = 0; cell < 81; cell++) {
    if (board[cell] !== 0) continue
    let mask = bitOf(solution[cell]!)
    for (let digit = 1; digit <= 9; digit++) if (random() >= drop) mask |= bitOf(digit)
    for (const peer of PEERS[cell]!) if (board[peer] !== 0) mask &= ~bitOf(board[peer]!)
    candidates[cell] = mask
  }
  return { board, candidates, solution }
}

/**
 * The candidates of a puzzle, with random extra digits removed. A removed digit is never a solution
 * digit, so the puzzle keeps exactly one solution. A technique that needs one solution may run here.
 */
function uniqueState(givens: readonly number[], solution: readonly number[], random: () => number): State {
  const drop = random() * 0.8
  const candidates = computeCandidates(givens)
  for (let cell = 0; cell < 81; cell++) {
    for (let digit = 1; digit <= 9; digit++) {
      if (candidates[cell]! & bitOf(digit) && digit !== solution[cell] && random() < drop)
        candidates[cell]! &= ~bitOf(digit)
    }
  }
  return { board: [...givens], candidates, solution }
}

const uniqueStates: State[] = LEVELS.flatMap((level, index) =>
  [1, 2, 3, 4].flatMap((seed) => {
    const { givens, solution } = ungradedPuzzle(level, seed)
    const random = createRandom(index * 100 + seed + 50)
    return Array.from({ length: STATES_PER_SOLUTION }, () => uniqueState(givens, solution, random))
  }),
)

const states: State[] = LEVELS.flatMap((level, index) =>
  [1, 2, 3, 4].flatMap((seed) => {
    const { solution } = ungradedPuzzle(level, seed)
    const random = createRandom(index * 100 + seed)
    return Array.from({ length: STATES_PER_SOLUTION }, () => fuzzState(solution, random))
  }),
)

const fired = new Map<string, number>()

describe('technique fuzz', () => {
  it.for(TECHNIQUE_ORDER.map((rank, index) => ({ rank, index })))(
    'rank $index ($rank.technique) returns only sound steps',
    ({ rank }) => {
      let count = 0
      for (const { board, candidates, solution } of rank.needsUnique ? uniqueStates : [...states, ...uniqueStates]) {
        const steps = nextSteps(candidates, board, [rank], { unique: rank.needsUnique })
        for (const step of steps) {
          count++
          expect(step.technique).toBe(rank.technique)
          expectWellFormed(step, candidates)
          expect(step.placements.length + step.eliminations.length).toBeGreaterThan(0)
          for (const { cell, digit } of step.placements) {
            expect(board[cell]).toBe(0)
            expect(digit).toBe(solution[cell])
          }
          for (const { cell, digit } of step.eliminations) {
            expect(board[cell]).toBe(0)
            expect(candidates[cell]! & bitOf(digit)).not.toBe(0)
            expect(digit).not.toBe(solution[cell])
          }
          for (const cell of step.pattern) expect(board[cell]).toBe(0)
          for (const link of step.links ?? []) {
            expect(candidates[link.from]! & bitOf(link.digit)).not.toBe(0)
            expect(candidates[link.to]! & bitOf(link.digit)).not.toBe(0)
          }
          for (const unit of step.units) expect(UNITS[unit]).toBeDefined()
        }
      }
      fired.set(`${rank.technique}/${rank.unitKinds?.join() ?? ''}`, count)
    },
  )

  it('fires every rank at least once', () => {
    expect(fired.size).toBe(TECHNIQUE_ORDER.length)
    expect([...fired.entries()].filter(([, count]) => count === 0)).toEqual([])
  })
})
