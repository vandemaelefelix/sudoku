import { StyleSheet } from 'react-native'
import { render, screen } from '@testing-library/react-native'
import { colourTectonicRegions, TECTONIC_TINT_COUNT } from '@sudoku/core'
import { sampleSession } from '@/tectonic/sample.testkit'
import { boardEdges, sudokuBoard, tectonicBoard } from '@/gameKit/utils/boardModel.utils'
import { contrastRatio } from '@/theme/contrast.utils'
import { cobalt } from '@/theme/themes/cobalt'
import { BoardCardGrid } from './BoardCardGrid'

const SUDOKU = sudokuBoard()
const SUDOKU_DIGITS = Array.from({ length: 81 }, (_cell, cell) => ({ digit: (cell % 9) + 1, given: cell % 2 === 0 }))

function style(id: string) {
  return StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
}

function tectonic() {
  const { layout, givens, solution } = sampleSession()
  const model = tectonicBoard(layout)
  const digits = solution.map((digit, cell) => ({ digit, given: givens[cell] !== 0 }))
  const tints = colourTectonicRegions(layout, TECTONIC_TINT_COUNT)
  return { model, digits, tints }
}

function renderSudoku() {
  render(<BoardCardGrid model={SUDOKU} digits={SUDOKU_DIGITS} digitSize={15} testIDPrefix="card" />)
}

function renderTectonic() {
  const { model, digits, tints } = tectonic()
  render(<BoardCardGrid model={model} digits={digits} tints={tints} digitSize={12} testIDPrefix="tectonic-card" />)
  return { model, digits, tints }
}

it('draws every cell with its digit', () => {
  renderSudoku()
  const cells = screen.getAllByTestId(/^card-cell-\d+$/, { includeHiddenElements: true })
  expect(cells).toHaveLength(81)
  expect(cells.map((cell) => cell.props.children)).toEqual(SUDOKU_DIGITS.map((entry) => entry.digit))
})

// Nine cells of 11.11 % width wrapped after eight on an iPhone, so the grid is nine rows of nine cells.
it('lays the cells out as rows of cols', () => {
  renderSudoku()
  const rows = screen.getAllByTestId(/^card-row-\d$/, { includeHiddenElements: true })
  expect(rows).toHaveLength(9)
  for (const row of rows) expect(row.children).toHaveLength(9)
})

it('draws the Tectonic cells with the given or the entry of each cell', () => {
  const { model, digits } = renderTectonic()
  const cells = screen.getAllByTestId(/^tectonic-card-cell-\d+$/, { includeHiddenElements: true })
  expect(cells).toHaveLength(model.rows * model.cols)
  expect(cells.map((cell) => cell.props.children)).toEqual(digits.map((entry) => entry.digit))
})

it('hides the grid from VoiceOver: the card label says the result', () => {
  renderSudoku()
  expect(screen.getByTestId('card-grid', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true)
})

it('centres a non-square grid inside the finish card', () => {
  renderTectonic()
  const grid = StyleSheet.flatten(screen.getByTestId('tectonic-card-grid', { includeHiddenElements: true }).props.style)
  expect(grid.alignSelf).toBe('center')
})

it('draws the walls and lines in one canvas over the cells', () => {
  renderSudoku()
  expect(screen.getAllByTestId('tectonic-board-lines', { includeHiddenElements: true })).toHaveLength(1)
})

it('draws the 3 x 3 box walls of a Sudoku board through the model', () => {
  const edges = boardEdges(SUDOKU)
  const walls = edges.edges.filter((_edge, index) => edges.thick[index])
  expect(walls).toHaveLength(2 * 2 * 9)
})

it('uses cell digit colours that keep 4.5 : 1 contrast on every region tint', () => {
  renderTectonic()
  const { digits } = tectonic()
  const givenStyle = style(`tectonic-card-cell-${digits.findIndex((entry) => entry.given)}`)
  const entryStyle = style(`tectonic-card-cell-${digits.findIndex((entry) => !entry.given)}`)
  expect(givenStyle.color).toBe(cobalt.components.cell.given)
  expect(entryStyle.color).toBe(cobalt.components.cell.entry)
  for (const tint of cobalt.components.cell.regionTints) {
    expect(contrastRatio(String(givenStyle.color), tint)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(String(entryStyle.color), tint)).toBeGreaterThanOrEqual(4.5)
  }
})

it('uses the finish card colours when the cells have no tint', () => {
  renderSudoku()
  const given = StyleSheet.flatten(screen.getByTestId('card-cell-0', { includeHiddenElements: true }).props.style)
  expect(given.color).toBe(cobalt.components.finishCard.given)
})
