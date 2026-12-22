import { colourTectonicRegions, TECTONIC_TINT_COUNT, tectonicTouching } from '@sudoku/core'
import { sampleSession } from '@/tectonic/sample.testkit'
import { cellViews, conflictCells } from './cell.utils'

const session = sampleSession()
const { layout } = session
const tints = colourTectonicRegions(layout, TECTONIC_TINT_COUNT)

it('gives each cell the tint of its region', () => {
  cellViews(session, tints, false).forEach((view, cell) => expect(view.tint).toBe(tints[layout.regionOf[cell]!]))
})

it('shows the givens as given and the selected cell as selected', () => {
  const empty = session.givens.findIndex((given) => given === 0)
  const given = session.givens.findIndex((value) => value !== 0)
  const views = cellViews({ ...session, selected: empty }, tints, false)
  expect(views[given]).toMatchObject({ digit: session.givens[given], digitStyle: 'given', selected: false })
  expect(views[empty]).toMatchObject({ digit: 0, selected: true })
})

it('marks both cells of a repeated digit in a region (TF-15)', () => {
  const [first, second] =
    layout.regions
      .map((cells) => cells.filter((cell) => session.givens[cell] === 0))
      .find((cells) => cells.length >= 2) ?? []
  const entries = session.entries.map((digit, cell) => (cell === first || cell === second ? 1 : digit))
  const game = { ...session, entries }
  expect([...conflictCells(game)]).toEqual(expect.arrayContaining([first, second]))
  const views = cellViews(game, tints, false)
  expect(views[first!]).toMatchObject({ fill: 'conflict', digitStyle: 'wrong' })
  expect(views[second!]).toMatchObject({ fill: 'conflict', digitStyle: 'wrong' })
})

it('marks no conflict on a new game', () => {
  expect(conflictCells(session).size).toBe(0)
})

it('hides the digits and the selection while the game is paused, but keeps the regions', () => {
  const given = session.givens.findIndex((value) => value !== 0)
  const views = cellViews({ ...session, selected: given }, tints, true)
  expect(views.every((view) => view.digit === 0 && !view.selected)).toBe(true)
  expect(views.map((view) => view.tint)).toEqual(cellViews(session, tints, false).map((view) => view.tint))
})

describe('notes (TF-19)', () => {
  const empty = session.givens.findIndex((given) => given === 0)
  const noted = { ...session, notes: session.notes.map((notes, cell) => (cell === empty ? [1, 2] : notes)) }

  it('shows the notes of an empty cell as digits in order', () => {
    expect(cellViews(noted, tints, false)[empty]!.notes).toBe('12')
  })

  it('shows no notes on a filled cell, on a new game or while paused', () => {
    expect(cellViews(session, tints, false).every((view) => view.notes === '')).toBe(true)
    expect(cellViews(noted, tints, true)[empty]!.notes).toBe('')
    const filled = { ...noted, entries: noted.entries.map((digit, cell) => (cell === empty ? 1 : digit)) }
    expect(cellViews(filled, tints, false)[empty]!.notes).toBe('')
  })
})

const cellsWith = (shades: string[], shade: string) => shades.flatMap((value, cell) => (value === shade ? [cell] : []))

describe('assist shades (TF-21)', () => {
  const ALL = { region: true, neighbours: true, sameNumbers: true }
  const NONE = { region: false, neighbours: false, sameNumbers: false }
  // A given whose digit sits in another cell too, so the same-number shade has a target.
  const selected = session.givens.findIndex(
    (digit, cell) => digit !== 0 && session.givens.some((other, mate) => mate !== cell && other === digit),
  )
  const game = { ...session, selected }
  const region = layout.regions[layout.regionOf[selected]!]!.filter((cell) => cell !== selected)
  const near = tectonicTouching(layout.rows, layout.cols)[selected]!
  const twins = session.givens.flatMap((digit, cell) =>
    cell !== selected && digit === session.givens[selected] ? [cell] : [],
  )
  const shadesOf = (assists: typeof ALL) => cellViews(game, tints, false, assists).map((view) => view.shade)

  it('has a selected cell with a twin for these tests', () => {
    expect(selected).toBeGreaterThanOrEqual(0)
    expect(twins.length).toBeGreaterThan(0)
  })

  it('shades the region and the 8 touching cells as peers, and the same number as same', () => {
    const shades = shadesOf(ALL)
    expect(cellsWith(shades, 'same')).toEqual(twins)
    expect(cellsWith(shades, 'peer')).toEqual(
      [...new Set([...region, ...near])].filter((cell) => !twins.includes(cell)).sort((a, b) => a - b),
    )
    expect(shades[selected]).toBe('none')
  })

  it('shades each group on its own switch', () => {
    expect(cellsWith(shadesOf({ ...NONE, region: true }), 'peer')).toEqual([...region].sort((a, b) => a - b))
    expect(cellsWith(shadesOf({ ...NONE, neighbours: true }), 'peer')).toEqual([...near].sort((a, b) => a - b))
    expect(cellsWith(shadesOf({ ...NONE, sameNumbers: true }), 'same')).toEqual(twins)
  })

  it('shades nothing with every assist off, with nothing selected or while paused', () => {
    expect(new Set(shadesOf(NONE))).toEqual(new Set(['none']))
    const unselected = cellViews({ ...session, selected: null }, tints, false, ALL)
    expect(new Set(unselected.map((view) => view.shade))).toEqual(new Set(['none']))
    const paused = cellViews(game, tints, true, ALL)
    expect(new Set(paused.map((view) => view.shade))).toEqual(new Set(['none']))
  })
})

it('shows only the hint while one is open: no selection and no shades (ADR-032)', () => {
  const game = { ...sampleSession(), selected: 0 }
  const plain = game.layout.regions.map(() => 0)
  const views = cellViews(game, plain, false, undefined, { focus: [], pattern: [], target: [1] })
  expect(views.every((view) => !view.selected && view.shade === 'none')).toBe(true)
  expect(views[1]!.hintFill).toBe('target')
})
