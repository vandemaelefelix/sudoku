import { describe, expect, it } from 'vitest'
import { cases } from './grade.fixture'
import { gradePuzzle } from './grade'
import { makePuzzle } from './layout'
import { smallLayout, SMALL_GIVENS } from './small.fixture'

describe('the grader agrees with the Python grader', () => {
  it.each(cases)('$name', (item) => {
    expect(gradePuzzle(makePuzzle(item.layout, item.givens))).toEqual({
      level: item.level,
      solvableByTechnique: item.solvableByTechnique,
    })
  })

  it('covers every level and a puzzle that no technique solves', () => {
    expect(new Set(cases.map((item) => item.level))).toEqual(new Set(['easy', 'medium', 'hard', 'expert']))
    expect(cases.some((item) => !item.solvableByTechnique)).toBe(true)
  })
})

describe('gradePuzzle', () => {
  it('grades a puzzle that the singles solve as easy', () => {
    expect(gradePuzzle(makePuzzle(smallLayout(), SMALL_GIVENS))).toEqual({ level: 'easy', solvableByTechnique: true })
  })

  it('grades a puzzle with no givens expert and flags it', () => {
    const blank = makePuzzle(
      smallLayout(),
      Array.from({ length: 9 }, () => 0),
    )
    expect(gradePuzzle(blank)).toEqual({ level: 'expert', solvableByTechnique: false })
  })
})
