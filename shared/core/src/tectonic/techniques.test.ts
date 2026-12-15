import { describe, expect, it } from 'vitest'
import { solve } from './solver'
import { makePuzzle } from './layout'
import { smallLayout } from './small.fixture'
import {
  applyStep,
  findHiddenSingle,
  findHiddenSubset,
  findNakedSingle,
  findNakedSubset,
  findSharedNeighbour,
  findTrialAndError,
  nextStep,
  propagate,
  stateFromBoard,
  TECHNIQUE_LEVEL,
  TECHNIQUE_ORDER,
  type State,
  type Step,
} from './techniques'
import { cases } from './grade.fixture'

const FINDERS = [
  findNakedSingle,
  findHiddenSingle,
  findSharedNeighbour,
  findNakedSubset,
  findHiddenSubset,
  findTrialAndError,
]

const bits = (...digits: number[]) => digits.reduce((mask, digit) => mask | (1 << (digit - 1)), 0)

// The small layout has region 0 = cells 0, 1, 2, 3, 4 and region 1 = cells 5, 8, 7, 6. A state is plain data,
// so a test sets the masks that the technique needs.
function smallState(masks: Record<number, number>): State {
  const layout = smallLayout()
  const state = stateFromBoard(
    layout,
    Array.from({ length: 9 }, () => 0),
  )!
  for (const [cell, mask] of Object.entries(masks)) state.cands[Number(cell)] = mask
  return state
}

describe('stateFromBoard', () => {
  it('gives null for a board that breaks a rule', () => {
    expect(stateFromBoard(smallLayout(), [1, 1, 0, 0, 0, 0, 0, 0, 0])).toBeNull()
  })
  it('gives the candidates of the board', () => {
    const state = stateFromBoard(smallLayout(), [1, 0, 0, 0, 0, 0, 0, 0, 0])!
    expect(state.cands[0]).toBe(bits(1))
    expect(state.cands[1]! & bits(1)).toBe(0)
  })
})

describe('the six techniques on a small board', () => {
  it('naked single places the only candidate', () => {
    const step = findNakedSingle(smallState({ 4: bits(5) }))!
    expect(step.placements).toEqual([{ cell: 4, digit: 5 }])
    expect(step.pattern).toEqual([4])
    expect(step.digits).toEqual([5])
  })

  it('hidden single places a digit that fits in one cell of the region', () => {
    const masks = {
      0: bits(1, 2, 3, 4),
      1: bits(1, 2, 3, 4),
      2: bits(1, 2, 3, 4),
      3: bits(1, 2, 3, 4),
      4: bits(1, 2, 3, 4, 5),
    }
    const step = findHiddenSingle(smallState(masks))!
    expect(step).toMatchObject({ technique: 'hiddenSingle', region: 0, pattern: [4], digits: [5] })
    expect(step.placements).toEqual([{ cell: 4, digit: 5 }])
  })

  it('shared neighbour removes a digit from the cell that touches every holder', () => {
    // In region 1, the digit 4 fits only in cells 5 and 8. Cell 4 touches both and is in another region.
    const state = smallState({
      0: bits(5),
      1: bits(5),
      2: bits(5),
      3: bits(5),
      5: bits(1, 4),
      8: bits(2, 4),
      7: bits(1, 2, 3),
      6: bits(1, 2, 3),
      4: bits(4, 5),
    })
    const step = findSharedNeighbour(state)!
    expect(step).toMatchObject({ technique: 'sharedNeighbour', region: 1, pattern: [5, 8], digits: [4] })
    expect(step.eliminations).toEqual([{ cell: 4, digit: 4 }])
  })

  it('naked subset removes the pair from the other cells of the region', () => {
    const state = smallState({ 0: bits(1, 2), 1: bits(1, 2), 2: bits(1, 2, 3), 3: bits(1, 2, 3, 4), 4: bits(3, 4, 5) })
    const step = findNakedSubset(state)!
    expect(step).toMatchObject({ technique: 'nakedSubset', region: 0, pattern: [0, 1], digits: [1, 2] })
    expect(step.eliminations).toEqual([
      { cell: 2, digit: 1 },
      { cell: 2, digit: 2 },
      { cell: 3, digit: 1 },
      { cell: 3, digit: 2 },
    ])
  })

  it('hidden subset removes the other digits from the cells that hold the pair', () => {
    const state = smallState({
      0: bits(1, 2, 3),
      1: bits(1, 2, 4),
      2: bits(3, 4, 5),
      3: bits(3, 4, 5),
      4: bits(3, 4, 5),
    })
    const step = findHiddenSubset(state)!
    expect(step).toMatchObject({ technique: 'hiddenSubset', region: 0, pattern: [0, 1], digits: [1, 2] })
    expect(step.eliminations).toEqual([
      { cell: 0, digit: 3 },
      { cell: 1, digit: 4 },
    ])
  })

  it('trial and error removes a digit that fails after the singles', () => {
    // Cells 0, 1 and 2 hold only 1 or 2. Region 0 cannot give three cells two digits, but no earlier technique
    // sees it. Putting 1 in cell 0 makes cell 1 and cell 2 share the digit 2, and the singles then fail.
    const state = smallState({ 0: bits(1, 2), 1: bits(1, 2), 2: bits(1, 2) })
    const step = findTrialAndError(state)!
    expect(step).toEqual({
      technique: 'trialAndError',
      placements: [],
      eliminations: [{ cell: 0, digit: 1 }],
      pattern: [0],
      digits: [1],
    })
  })
})

describe('propagate and nextStep', () => {
  it('places the singles', () => {
    const state = smallState({ 4: bits(5) })
    expect(propagate(state)).toBe(true)
    expect(state.values[4]).toBe(5)
  })

  it('fails on a contradiction', () => {
    expect(propagate(smallState({ 0: bits(1), 1: bits(1) }))).toBe(false)
  })

  it('leaves out the skipped techniques', () => {
    const state = smallState({ 4: bits(5) })
    expect(nextStep(state)!.technique).toBe('nakedSingle')
    expect(nextStep(state, ['nakedSingle'])?.technique).not.toBe('nakedSingle')
  })

  it('gives null when a guess two steps deep is needed', () => {
    const item = cases.find((c) => !c.solvableByTechnique)!
    const state = stateFromBoard(item.layout, item.givens)!
    for (let step = nextStep(state); step !== null; step = nextStep(state)) expect(applyStep(state, step)).toBe(true)
    expect(nextStep(state)).toBeNull()
    expect(state.values).toContain(0)
  })
})

describe('the technique levels', () => {
  it('follow ADR-036', () => {
    expect(TECHNIQUE_ORDER.map((id) => TECHNIQUE_LEVEL[id])).toEqual([
      'easy',
      'easy',
      'medium',
      'hard',
      'hard',
      'expert',
    ])
  })
})

const solvable = cases.filter((item) => item.solvableByTechnique)

// Runs every finder on every state of the puzzle, not only the easiest one that fires.
function walk(item: (typeof cases)[number], visit: (step: Step, solution: readonly number[]) => void) {
  const puzzle = makePuzzle(item.layout, item.givens)
  const { count, solution } = solve(puzzle)
  expect(count).toBe(1)
  const state = stateFromBoard(puzzle.layout, puzzle.givens)!
  for (let guard = 0; guard < 2000 && state.values.includes(0); guard++) {
    const step = nextStep(state)
    if (step === null) break
    for (const finder of FINDERS) {
      const found = finder(state)
      if (found !== null) visit(found, solution!)
    }
    expect(applyStep(state, step)).toBe(true)
  }
  expect(state.values).toEqual(solution)
}

// Each step has to agree with the unique solution: a placement is the solution digit, and an elimination is not.
describe('every step is sound on the graded puzzles', () => {
  it.each(solvable)('$name', (item) => {
    walk(item, (found, solution) => {
      expect(found.placements.length + found.eliminations.length).toBeGreaterThan(0)
      for (const { cell, digit } of found.placements) expect(solution[cell]).toBe(digit)
      for (const { cell, digit } of found.eliminations) expect(solution[cell]).not.toBe(digit)
    })
  })

  it('meets every technique', () => {
    const seen = new Set<string>()
    for (const item of solvable) walk(item, (found) => seen.add(found.technique))
    expect(seen).toEqual(new Set(TECHNIQUE_ORDER))
  })
})
