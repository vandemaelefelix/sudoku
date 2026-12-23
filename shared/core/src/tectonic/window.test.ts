import { describe, expect, it } from 'vitest'
import { generate, WINDOW_ABOVE_CELLS } from './generator'
import { solvableUpTo } from './grade'
import { isComplete } from './rules'

describe('a grid above the window limit', () => {
  it.each(['easy', 'medium', 'hard', 'expert'] as const)(
    'gives a puzzle that the full grader solves at %s',
    (level) => {
      for (let seed = 1; seed <= 3; seed++) {
        const { layout, givens, solution, level: graded } = generate(seed, 15, 14, level)
        expect(layout.rows * layout.cols).toBeGreaterThan(WINDOW_ABOVE_CELLS)
        expect(isComplete(layout, solution)).toBe(true)
        givens.forEach((digit, cell) => expect(digit === 0 || digit === solution[cell]).toBe(true))
        // A sound solve by technique also proves that the solution is the only one.
        expect(solvableUpTo({ layout, givens }, graded)).toBe(true)
      }
    },
    60_000,
  )
})
