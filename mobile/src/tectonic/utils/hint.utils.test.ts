import {
  planTectonicHint,
  tectonicRungsOf,
  type TectonicHintPlan,
  type TectonicHintRung,
  type TectonicStep,
} from '@sudoku/core'
import { createAppIntl } from '@/i18n/utils/intl.utils'
import { sampleSession } from '@/tectonic/sample.testkit'
import { hintCardView, hintFillOf, hintHighlight } from './hint.utils'

const game = sampleSession()
const plan = planTectonicHint(game)!
const english = createAppIntl('en')
const dutch = createAppIntl('nl')

const trial = (): TectonicHintPlan => {
  const cell = game.givens.findIndex((given) => given === 0)
  const digit = game.solution[cell]!
  const step: TectonicStep = {
    technique: 'trialAndError',
    placements: [],
    eliminations: [{ cell, digit }],
    pattern: [cell],
    digits: [digit],
  }
  const last: TectonicStep = { ...step, technique: 'nakedSingle', placements: [{ cell, digit }], eliminations: [] }
  return { kind: 'steps', layout: game.layout, steps: [step, last], answer: { cell, digit } }
}

it('gives every rung of a plan its own text, with the technique name from rung 2 (TF-24)', () => {
  expect(plan.kind).toBe('steps')
  const texts = ([1, 2, 3, 4] as TectonicHintRung[]).map((rung) => hintCardView(english, { plan, step: 0, rung }).text)
  expect(new Set(texts).size).toBe(4)
  const step = (plan as Extract<TectonicHintPlan, { kind: 'steps' }>).steps[0]!
  expect(hintCardView(english, { plan, step: 0, rung: 1 }).title).toBe('Hint')
  const name = hintCardView(english, { plan, step: 0, rung: 2 })
  expect(name.title).not.toBe('Hint')
  expect(name.text).toContain(name.title)
  expect(step.technique).toBeDefined()
})

it('gives the same ids a Dutch text', () => {
  for (const rung of [1, 2, 3, 4] as TectonicHintRung[]) {
    const view = hintCardView(dutch, { plan, step: 0, rung })
    expect(view.text).not.toMatch(/tectonic\./)
    expect(view.text).not.toBe(hintCardView(english, { plan, step: 0, rung }).text)
  }
})

it('shows only the answer for trial and error, with no rung dots and no More help (TF-25)', () => {
  const only = trial()
  expect(tectonicRungsOf(only, 0)).toEqual([4])
  const view = hintCardView(english, { plan: only, step: 0, rung: 4 })
  expect(view.rung).toBeNull()
  expect(view.title).toBe('Trial and error')
  expect(view.text).toMatch(/^No technique fits\. Try \d in the marked cell/)
  expect(view.buttons.map((button) => button.action)).toEqual(['hintNext'])
})

it('offers More help and Show answer on rungs 1 to 3, and Fill it on the last answer', () => {
  const actions = (rung: TectonicHintRung) =>
    hintCardView(english, { plan, step: 0, rung }).buttons.map((button) => button.action)
  expect(actions(1)).toEqual(['hintMore', 'hintAnswer'])
  expect(actions(3)).toEqual(['hintMore', 'hintAnswer'])
  const count = (plan as Extract<TectonicHintPlan, { kind: 'steps' }>).steps.length
  expect(hintCardView(english, { plan, step: count - 1, rung: 4 }).buttons.map((button) => button.action)).toEqual([
    'hintFill',
  ])
})

it('marks the region on rung 1, the pattern on rung 2 and the target on rung 4', () => {
  const steps = (plan as Extract<TectonicHintPlan, { kind: 'steps' }>).steps
  const step = steps[0]!
  const one = hintHighlight({ plan, step: 0, rung: 1 })!
  expect(one.pattern).toEqual([])
  // A naked single has no region: its cell is all that the card talks about, so it is the target at once.
  expect(one.target).toEqual(step.region === undefined ? step.pattern : [])
  expect(one.focus).toEqual(step.region === undefined ? [] : game.layout.regions[step.region])
  expect(hintHighlight({ plan, step: 0, rung: 2 })!.pattern).toEqual(step.pattern)
  expect(hintHighlight({ plan, step: 0, rung: 3 })!.target).toEqual(step.region === undefined ? step.pattern : [])
  const four = hintHighlight({ plan, step: 0, rung: 4 })!
  expect(four.target.length).toBeGreaterThan(0)
  expect(hintFillOf(four.target[0]!, four)).toBe('target')
  expect(hintHighlight(null)).toBeNull()
  expect(hintFillOf(0, null)).toBe('none')
})

it('names no row, column or region number', () => {
  const count = (plan as Extract<TectonicHintPlan, { kind: 'steps' }>).steps.length
  for (let step = 0; step < count; step++) {
    for (const rung of [1, 2, 3, 4] as TectonicHintRung[]) {
      const { text } = hintCardView(english, { plan, step, rung })
      expect(text).not.toMatch(/\b(row|column) \d|\bregion \d/i)
    }
  }
})
