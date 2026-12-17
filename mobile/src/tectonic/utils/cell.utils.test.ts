import { colourTectonicRegions, TECTONIC_TINT_COUNT } from '@sudoku/core'
import { sampleSession } from '@/tectonic/sample.testkit'
import { cellViews, conflictCells } from './cell.utils'

const session = sampleSession()
const { layout } = session
const tints = colourTectonicRegions(layout, TECTONIC_TINT_COUNT)

it('draws a wall where two regions meet, a line inside a region and no edge at the frame', () => {
  const views = cellViews(session, tints, false)
  views.forEach((view, cell) => {
    const row = Math.floor(cell / layout.cols)
    const col = cell % layout.cols
    const right =
      col === layout.cols - 1 ? 'none' : layout.regionOf[cell] === layout.regionOf[cell + 1] ? 'line' : 'wall'
    const bottom =
      row === layout.rows - 1 ? 'none' : layout.regionOf[cell] === layout.regionOf[cell + layout.cols] ? 'line' : 'wall'
    expect([view.right, view.bottom]).toEqual([right, bottom])
  })
  // Every region has a wall on at least one side, or it fills the grid.
  expect(views.some((view) => view.right === 'wall' || view.bottom === 'wall')).toBe(true)
})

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
