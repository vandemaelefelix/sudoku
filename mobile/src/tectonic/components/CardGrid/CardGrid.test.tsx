import { StyleSheet } from 'react-native'
import { render, screen } from '@testing-library/react-native'
import { createTectonicGame, generateTectonic, type TectonicGame } from '@sudoku/core'
import { sampleSession } from '@/tectonic/sample.testkit'
import { contrastRatio } from '@/theme/contrast.utils'
import { cobalt } from '@/theme/themes/cobalt'
import { CardGrid } from './CardGrid'

function solvedBoard(): TectonicGame {
  const { layout, givens, solution } = sampleSession()
  const entries = solution.map((digit, cell) => (givens[cell] === 0 ? digit : 0))
  return { ...createTectonicGame({ layout, givens, solution }), entries }
}

it('draws all rows x cols cells with the given or the entry of each cell', () => {
  const board = solvedBoard()
  render(<CardGrid board={board} />)
  const cells = screen.getAllByTestId(/^tectonic-card-cell-\d+$/, { includeHiddenElements: true })
  expect(cells).toHaveLength(board.layout.rows * board.layout.cols)
  expect(cells.map((cell) => cell.props.children)).toEqual(board.solution)
})

it('lays the cells out as rows of cols', () => {
  const board = createTectonicGame(generateTectonic(1, 5, 4, 'easy'))
  render(<CardGrid board={board} />)
  const rows = screen.getAllByTestId(/^tectonic-card-row-\d+$/, { includeHiddenElements: true })
  expect(rows).toHaveLength(board.layout.rows)
  for (const row of rows) expect(row.children).toHaveLength(board.layout.cols)
})

it('centres a non-square grid inside the finish card', () => {
  const board = solvedBoard()
  render(<CardGrid board={board} />)
  const grid = StyleSheet.flatten(screen.getByTestId('tectonic-card-grid', { includeHiddenElements: true }).props.style)
  expect(grid.alignSelf).toBe('center')
})

it('uses cell digit colours that keep 4.5 : 1 contrast on every region tint', () => {
  const board = solvedBoard()
  render(<CardGrid board={board} />)
  const givenCell = board.givens.findIndex((digit) => digit !== 0)
  const entryCell = board.givens.findIndex((digit) => digit === 0)
  const givenStyle = StyleSheet.flatten(
    screen.getByTestId(`tectonic-card-cell-${givenCell}`, { includeHiddenElements: true }).props.style,
  )
  const entryStyle = StyleSheet.flatten(
    screen.getByTestId(`tectonic-card-cell-${entryCell}`, { includeHiddenElements: true }).props.style,
  )
  expect(givenStyle.color).toBe(cobalt.components.cell.given)
  expect(entryStyle.color).toBe(cobalt.components.cell.entry)
  for (const tint of cobalt.components.cell.regionTints) {
    expect(contrastRatio(String(givenStyle.color), tint)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(String(entryStyle.color), tint)).toBeGreaterThanOrEqual(4.5)
  }
})

it('hides the grid from VoiceOver: the card label says the result', () => {
  const board = solvedBoard()
  render(<CardGrid board={board} />)
  expect(
    screen.getByTestId('tectonic-card-grid', { includeHiddenElements: true }).props.accessibilityElementsHidden,
  ).toBe(true)
})

it('draws the walls and lines in one canvas over the cells', () => {
  render(<CardGrid board={solvedBoard()} />)
  expect(screen.getAllByTestId('tectonic-board-lines', { includeHiddenElements: true })).toHaveLength(1)
})
