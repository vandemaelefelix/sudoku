import { describe, expect, it } from 'vitest'
import { cases } from './grade.fixture'
import { createGameFromPuzzle, place, select, valueAt, type Game } from './game'
import {
  HINT_MESSAGE_IDS,
  HINT_TECHNIQUE_ID,
  hintMessage,
  planHint,
  rungsOf,
  type HintPlan,
  type HintRung,
} from './hint'
import {
  applyStep,
  findHiddenSingle,
  findHiddenSubset,
  findNakedSingle,
  findNakedSubset,
  findSharedNeighbour,
  findTrialAndError,
  nextStep,
  stateFromBoard,
  TECHNIQUE_ORDER,
  type Step,
  type TechniqueId,
} from './techniques'
import { SMALL_GIVENS, SMALL_SOLUTION, smallLayout } from './small.fixture'

const games = cases.flatMap((item) => {
  if (item.layout.rows * item.layout.cols > 56) return []
  try {
    return [createGameFromPuzzle(item.layout, item.givens)]
  } catch {
    return []
  }
})

const FINDERS = [
  findNakedSingle,
  findHiddenSingle,
  findSharedNeighbour,
  findNakedSubset,
  findHiddenSubset,
  findTrialAndError,
]

/** Every step that the techniques take to solve a fixture puzzle, to find a step of each technique. */
const ALL_STEPS = cases.flatMap((item) => {
  const state = stateFromBoard(item.layout, item.givens)
  const steps: Step[] = []
  // oxlint-disable-next-line no-unmodified-loop-condition -- applyStep changes the state in place
  while (state !== null) {
    steps.push(...FINDERS.flatMap((find) => find(state) ?? []))
    const step = nextStep(state)
    if (step === null || !applyStep(state, step)) break
  }
  return steps
})

/** A plan of one fixture step of the technique. The step is not the last of a real plan, so it has an answer cell only. */
function planWith(technique: TechniqueId): Extract<HintPlan, { kind: 'steps' }> {
  const step = ALL_STEPS.find((item) => item.technique === technique)
  if (step === undefined) throw new Error(`No fixture step uses ${technique}`)
  return { kind: 'steps', steps: [step], answer: step.placements[0] ?? { cell: step.pattern[0]!, digit: 0 } }
}

describe('technique ids', () => {
  it('are namespaced apart from the Sudoku ids', () => {
    for (const technique of TECHNIQUE_ORDER) {
      expect(HINT_TECHNIQUE_ID[technique]).toBe(`tectonic.technique.${technique}`)
    }
  })
})

describe.each(TECHNIQUE_ORDER.filter((id) => id !== 'trialAndError'))('%s', (technique) => {
  const plan = planWith(technique)
  const index = plan.steps.findIndex((step) => step.technique === technique)

  it('offers four rungs with tectonic keys', () => {
    expect(rungsOf(plan.steps[index]!)).toEqual([1, 2, 3, 4])
    for (const rung of [1, 2, 3, 4] as HintRung[]) {
      const text = hintMessage(plan, index, rung)
      expect(text.id.startsWith('tectonic.hint.')).toBe(true)
      expect(HINT_MESSAGE_IDS).toContain(text.id)
    }
    expect(hintMessage(plan, index, 1).id).toBe(`tectonic.hint.${technique}.look`)
    expect(hintMessage(plan, index, 3).id).toBe(`tectonic.hint.${technique}.why`)
  })

  it('names the technique on rung 2', () => {
    const text = hintMessage(plan, index, 2)
    expect(text.id).toBe('tectonic.hint.technique')
    expect(text.technique).toBe(`tectonic.technique.${technique}`)
  })

  it('passes the step data as params', () => {
    const step = plan.steps[index]!
    const why = hintMessage(plan, index, 3).values
    const expected: Record<string, unknown> =
      technique === 'nakedSingle'
        ? { cell: { kind: 'cell', cell: step.pattern[0] }, digit: step.digits[0] }
        : { region: { kind: 'region', region: step.region } }
    expect(why).toMatchObject(expected)
  })

  it('lists the cells and digits of a subset', () => {
    const step = plan.steps[index]!
    const why = hintMessage(plan, index, 3).values
    const subset = technique === 'nakedSubset' || technique === 'hiddenSubset'
    expect(why.cells !== undefined).toBe(subset || technique === 'sharedNeighbour')
    expect(why.digits).toEqual(subset ? { kind: 'digits', digits: step.digits } : undefined)
  })
})

describe('the answer rung', () => {
  it('puts the digit on the last step', () => {
    const plan = planWith('nakedSingle')
    const last = plan.steps.length - 1
    expect(hintMessage(plan, last, 4)).toEqual({
      id: 'tectonic.hint.put',
      values: { cell: { kind: 'cell', cell: plan.answer.cell }, digit: plan.answer.digit },
    })
  })

  it('removes digits on an elimination step', () => {
    const plan = planWith('sharedNeighbour')
    const index = plan.steps.findIndex((step) => step.technique === 'sharedNeighbour')
    const text = hintMessage(plan, index, 4)
    expect(text.id).toBe('tectonic.hint.remove')
    expect(text.values.digits).toEqual({ kind: 'digits', digits: [plan.steps[index]!.digits[0]] })
  })
})

describe('trial and error', () => {
  const plan = planWith('trialAndError')

  it('shows the answer rung only', () => {
    const index = plan.steps.findIndex((step) => step.technique === 'trialAndError')
    expect(rungsOf(plan.steps[index]!)).toEqual([4])
    expect(hintMessage(plan, index, 4).id).toBe('tectonic.hint.trialAndError.answer')
    for (const rung of [1, 2, 3] as HintRung[]) expect(() => hintMessage(plan, index, rung)).toThrow(RangeError)
  })
})

const small = (): Game => createGameFromPuzzle(smallLayout(), SMALL_GIVENS)

describe('planHint', () => {
  it('returns null on a solved board', () => {
    let game = small()
    for (let cell = 0; cell < SMALL_SOLUTION.length; cell++) {
      if (valueAt(game, cell) === 0) game = place(select(game, cell), SMALL_SOLUTION[cell]!)
    }
    expect(game.status).toBe('won')
    expect(planHint(game)).toBeNull()
  })

  it('gives a mistake plan for a wrong entry', () => {
    const game = small()
    const wrong = SMALL_SOLUTION[3] === 1 ? 2 : 1
    const plan = planHint(place(select(game, 3), wrong))
    expect(plan).toEqual({ kind: 'mistake', cell: 3 })
    expect(hintMessage(plan!, 0, 3)).toEqual({
      id: 'tectonic.hint.mistake',
      values: { cell: { kind: 'cell', cell: 3 } },
    })
  })

  it('does not change the game', () => {
    const game = small()
    const before = JSON.stringify(game)
    planHint(game)
    expect(JSON.stringify(game)).toBe(before)
  })

  it('throws for a step the plan lacks', () => {
    const plan = planHint(small())!
    expect(() => hintMessage(plan, 99, 1)).toThrow(RangeError)
  })

  it('ends a steps plan at a placement of the solution', () => {
    const plans = games.flatMap((game) => {
      const plan = planHint(game)
      return plan?.kind === 'steps' ? [{ game, plan }] : []
    })
    expect(plans.length).toBeGreaterThan(0)
    expect(plans.map(({ game, plan }) => game.solution[plan.answer.cell] === plan.answer.digit)).not.toContain(false)
    expect(Math.max(...plans.map(({ plan }) => plan.steps.length))).toBeLessThanOrEqual(6)
  })
})
