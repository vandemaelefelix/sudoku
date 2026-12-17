import { describe, expect, it } from 'vitest'
import { cases } from './grade.fixture'
import { createGame, createGameFromPuzzle, place, select, valueAt, type Game } from './game'
import {
  HINT_MESSAGE_IDS,
  HINT_TECHNIQUE_ID,
  HINT_TECHNIQUE_TEXT_KEYS,
  hintMessage,
  planHint,
  rungsOf,
  type HintPlan,
  type HintRung,
} from './hint'
import { solve } from './solver'
import { applyStep, findHiddenSubset, nextStep, stateFromBoard, TECHNIQUE_ORDER, type TechniqueId } from './techniques'
import { SMALL_GIVENS, SMALL_SOLUTION, smallLayout } from './small.fixture'

type StepsPlan = Extract<HintPlan, { kind: 'steps' }>

/** A game of a fixture puzzle with `entries` on the empty cells. The puzzle may have several solutions. */
function gameOf(item: (typeof cases)[number], values: readonly number[]): Game {
  const solution = solve({ layout: item.layout, givens: item.givens }, 1).solution!
  const game = createGame({ layout: item.layout, givens: item.givens, solution })
  return { ...game, entries: values.map((value, cell) => (item.givens[cell] === 0 ? value : 0)) }
}

/** Every board that the techniques pass on the way to the solution of each unique fixture puzzle, with its plan. */
const REAL = cases.flatMap((item) => {
  const state = stateFromBoard(item.layout, item.givens)
  const boards: { game: Game; plan: HintPlan }[] = []
  // oxlint-disable-next-line no-unmodified-loop-condition -- applyStep changes the state in place
  while (state !== null) {
    const game = gameOf(item, state.values)
    const plan = planHint(game)
    if (plan === null) break
    boards.push({ game, plan })
    const step = nextStep(state)
    if (step === null || !applyStep(state, step)) break
  }
  return boards
})

/** Boards of a player who filled a random share of the solution. The random numbers come from a fixed seed. */
const SPARSE = cases.flatMap((item, index) => {
  if (solve({ layout: item.layout, givens: item.givens }, 2).count !== 1) return []
  const solution = solve({ layout: item.layout, givens: item.givens }, 1).solution!
  let seed = index + 1
  const random = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
  }
  return Array.from({ length: 40 }, () => {
    const share = random()
    const game = gameOf(
      item,
      solution.map((digit) => (random() < share ? digit : 0)),
    )
    return { game, plan: planHint(game) }
  }).flatMap(({ game, plan }) => (plan === null ? [] : [{ game, plan }]))
})

/**
 * A plan of a real board that has the technique. No fixture board reaches a hidden subset through nextStep: a naked
 * subset of the other cells of the region always comes first. So the hidden subset plan holds the step of its finder
 * on a real board, and the end to end checks skip it.
 */
function realPlanWith(technique: TechniqueId): { game: Game; plan: StepsPlan } {
  for (const { game, plan } of [...REAL, ...SPARSE]) {
    if (plan.kind === 'steps' && plan.steps.some((step) => step.technique === technique)) return { game, plan }
  }
  for (const item of cases) {
    const state = stateFromBoard(item.layout, item.givens)
    // oxlint-disable-next-line no-unmodified-loop-condition -- applyStep changes the state in place
    while (state !== null) {
      const step = findHiddenSubset(state)
      if (step !== null && technique === 'hiddenSubset') {
        const plan: StepsPlan = { kind: 'steps', layout: item.layout, steps: [step], answer: { cell: 0, digit: 0 } }
        return { game: gameOf(item, state.values), plan }
      }
      const next = nextStep(state)
      if (next === null || !applyStep(state, next)) break
    }
  }
  throw new Error(`No real board gives a plan with ${technique}`)
}

describe('technique ids', () => {
  it('are namespaced apart from the Sudoku ids', () => {
    for (const technique of TECHNIQUE_ORDER) {
      expect(HINT_TECHNIQUE_ID[technique]).toBe(`tectonic.technique.${technique}`)
    }
  })

  it('give the catalogue keys of rung 2: a name and a definition each', () => {
    expect(HINT_TECHNIQUE_TEXT_KEYS).toHaveLength(12)
    expect(HINT_TECHNIQUE_TEXT_KEYS).toContain('tectonic.technique.trialAndError.definition')
    expect(HINT_TECHNIQUE_TEXT_KEYS).toContain('tectonic.technique.nakedSingle.name')
  })
})

describe.each(TECHNIQUE_ORDER.filter((id) => id !== 'hiddenSubset'))('end to end: %s', (technique) => {
  const { game, plan } = realPlanWith(technique)
  const index = plan.steps.findIndex((step) => step.technique === technique)

  it('plans a chain that ends at one placement of the solution', () => {
    const last = plan.steps.at(-1)!
    expect(last.placements).toHaveLength(1)
    expect(plan.steps.slice(0, -1).every((step) => step.placements.length === 0)).toBe(true)
    expect(plan.answer).toEqual(last.placements[0])
    expect(game.solution[plan.answer.cell]).toBe(plan.answer.digit)
    expect(plan.steps.length).toBeLessThanOrEqual(6)
    expect(plan.steps.map((step) => step.technique)).toContain(technique)
  })

  it('has tectonic keys on every rung it offers', () => {
    const rungs = rungsOf(plan, index)
    expect(rungs).toEqual(technique === 'trialAndError' ? [4] : [1, 2, 3, 4])
    for (const rung of rungs) {
      const text = hintMessage(plan, index, rung)
      expect(HINT_MESSAGE_IDS).toContain(text.id)
    }
  })
})

describe.each(TECHNIQUE_ORDER.filter((id) => id !== 'trialAndError'))('four rungs: %s', (technique) => {
  const { plan } = realPlanWith(technique)
  const index = plan.steps.findIndex((step) => step.technique === technique)
  const step = plan.steps[index]!

  it('gives the look and the why key of the technique', () => {
    expect(hintMessage(plan, index, 1).id).toBe(`tectonic.hint.${technique}.look`)
    expect(hintMessage(plan, index, 3).id).toBe(`tectonic.hint.${technique}.why`)
  })

  it('names the technique on rung 2', () => {
    expect(hintMessage(plan, index, 2)).toEqual({
      id: 'tectonic.hint.technique',
      values: {},
      technique: `tectonic.technique.${technique}`,
    })
  })

  it('answers with a put or a remove', () => {
    const id = hintMessage(plan, index, 4).id
    expect(id).toBe(step.placements.length > 0 ? 'tectonic.hint.put' : 'tectonic.hint.remove')
  })
})

describe('params', () => {
  it('naked single: the cell and the digit', () => {
    const { plan } = realPlanWith('nakedSingle')
    const index = plan.steps.findIndex((step) => step.technique === 'nakedSingle')
    const step = plan.steps[index]!
    expect(hintMessage(plan, index, 1).values).toEqual({ cell: { kind: 'cell', cell: step.pattern[0] } })
    expect(hintMessage(plan, index, 3).values).toEqual({
      cell: { kind: 'cell', cell: step.pattern[0] },
      digit: step.digits[0],
    })
  })

  it('hidden single: the region with its cells, the digit and the cell', () => {
    const { plan } = realPlanWith('hiddenSingle')
    const index = plan.steps.findIndex((step) => step.technique === 'hiddenSingle')
    const step = plan.steps[index]!
    const region = { kind: 'region', region: step.region, cells: plan.layout.regions[step.region!] }
    expect(hintMessage(plan, index, 1).values).toEqual({ region, digit: step.digits[0] })
    expect(hintMessage(plan, index, 3).values).toEqual({
      region,
      cell: { kind: 'cell', cell: step.pattern[0] },
      digit: step.digits[0],
    })
  })

  it('shared neighbour: the pattern cells and the cells that lose the digit', () => {
    const { plan } = realPlanWith('sharedNeighbour')
    const index = plan.steps.findIndex((step) => step.technique === 'sharedNeighbour')
    const step = plan.steps[index]!
    const values = hintMessage(plan, index, 3).values
    expect(values.cells).toEqual({ kind: 'cells', cells: step.pattern })
    expect(values.targets).toEqual({ kind: 'cells', cells: step.eliminations.map((item) => item.cell) })
    expect(values.digit).toBe(step.digits[0])
    expect(hintMessage(plan, index, 4).values.digits).toEqual({ kind: 'digits', digits: [step.digits[0]] })
  })

  it.each(['nakedSubset', 'hiddenSubset'] as const)('%s: the region, the cells and the digits', (technique) => {
    const { plan } = realPlanWith(technique)
    const index = plan.steps.findIndex((step) => step.technique === technique)
    const step = plan.steps[index]!
    expect(hintMessage(plan, index, 3).values).toEqual({
      region: { kind: 'region', region: step.region, cells: plan.layout.regions[step.region!] },
      cells: { kind: 'cells', cells: step.pattern },
      digits: { kind: 'digits', digits: step.digits },
    })
  })

  it('a step without a region throws on the look rung', () => {
    const { plan } = realPlanWith('hiddenSingle')
    const index = plan.steps.findIndex((step) => step.technique === 'hiddenSingle')
    const { region: _region, ...bare } = plan.steps[index]!
    const broken: StepsPlan = { ...plan, steps: [bare] }
    expect(() => hintMessage(broken, 0, 1)).toThrow(RangeError)
  })
})

describe('trial and error', () => {
  const { plan } = realPlanWith('trialAndError')
  const index = plan.steps.findIndex((step) => step.technique === 'trialAndError')

  it('shows the answer rung only', () => {
    expect(rungsOf(plan, index)).toEqual([4])
    const step = plan.steps[index]!
    expect(hintMessage(plan, index, 4)).toEqual({
      id: 'tectonic.hint.trialAndError.answer',
      values: { cell: { kind: 'cell', cell: step.pattern[0] }, digit: step.digits[0] },
    })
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

  it('gives a mistake plan with one card for a wrong entry', () => {
    const plan = planHint(place(select(small(), 3), 1))
    expect(plan).toEqual({ kind: 'mistake', cell: 3 })
    expect(rungsOf(plan!, 0)).toEqual([4])
    expect(hintMessage(plan!, 0, 4)).toEqual({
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
    expect(() => rungsOf(plan, 99)).toThrow(RangeError)
  })

  it('keeps only steps that lead to the placement', () => {
    const lengths = REAL.flatMap(({ plan }) => (plan.kind === 'steps' ? [plan.steps.length] : []))
    expect(Math.max(...lengths)).toBeLessThanOrEqual(6)
    const withChain = REAL.find(({ plan }) => plan.kind === 'steps' && plan.steps.length > 1)
    expect(withChain).toBeDefined()
  })

  it('gives the fallback when no step is left', () => {
    const stuck = REAL.find(({ plan }) => plan.kind === 'fallback')
    expect(stuck).toBeDefined()
    const plan = stuck!.plan
    expect(rungsOf(plan, 0)).toEqual([4])
    expect(hintMessage(plan, 0, 4).id).toBe('tectonic.hint.fallback')
  })

  it('gives the fallback when the plan is longer than the cap', () => {
    const { game, plan } = REAL.find(({ plan: item }) => item.kind === 'steps' && item.steps.length >= 2)! as {
      game: Game
      plan: StepsPlan
    }
    expect(planHint(game, plan.steps.length)).toEqual(plan)
    const capped = planHint(game, plan.steps.length - 1)
    expect(capped?.kind).toBe('fallback')
    expect(game.solution[(capped as { answer: { cell: number } }).answer.cell]).toBe(
      (capped as { answer: { digit: number } }).answer.digit,
    )
  })
})
