import type { CellLook } from '@/scan/utils/correction.utils'
import { correctionViews } from './correctionViews.utils'

const given: CellLook = { digit: '5', style: 'given', uncertain: false }
const unsure: CellLook = { digit: '7', style: 'entry', uncertain: true }
const empty: CellLook = { digit: '', style: 'empty', uncertain: false }
const state = {
  looks: [given, unsure, empty],
  open: null,
  conflicts: new Set<number>(),
  hints: {},
  solution: null,
  confidences: null,
}

describe('correctionViews', () => {
  it('names the digit and its face, and draws no base fill', () => {
    const [a, b, c] = correctionViews(state)
    expect(a).toMatchObject({ digit: 5, digitStyle: 'given', tint: -1 })
    expect(b).toMatchObject({ digit: 7, digitStyle: 'entry' })
    expect(c).toMatchObject({ digit: 0 })
  })

  it('rings a cell to check, solid when it is open, and fills it with the warning surface', () => {
    expect(correctionViews(state)[1]).toMatchObject({ check: 'unsure', warnFill: false })
    expect(correctionViews({ ...state, open: 1 })[1]).toMatchObject({ check: 'open', warnFill: true, selected: true })
    expect(correctionViews(state)[0]).toMatchObject({ check: 'none' })
  })

  it('marks a conflict with the fill and the digit colour, but not on the open cell', () => {
    const conflicts = new Set([0])
    expect(correctionViews({ ...state, conflicts })[0]).toMatchObject({ fill: 'conflict', badDigit: true })
    expect(correctionViews({ ...state, conflicts, open: 0 })[0]).toMatchObject({ fill: 'plain', badDigit: true })
  })

  it('gives the hint, the solution of an empty cell and the badge', () => {
    const views = correctionViews({
      ...state,
      hints: { 1: 2 },
      solution: [1, 2, 3],
      confidences: [null, { tag: 'H', value: '58', low: true }, null],
    })
    expect(views[1]).toMatchObject({
      cornerNote: '2',
      solutionDigit: 0,
      badgeTag: 'H',
      badgeValue: '58',
      badgeLow: true,
    })
    expect(views[2]).toMatchObject({ solutionDigit: 3, cornerNote: '' })
    expect(views[0]?.badgeTag).toBeUndefined()
  })
})
