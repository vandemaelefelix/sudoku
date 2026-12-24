import { render, screen } from '@testing-library/react-native'
import { PixelRatio, StyleSheet } from 'react-native'
import type { SharedValue } from 'react-native-reanimated'
import { isOpaque } from '@/gameKit/utils/boardLines.utils'
import { boardEdges, sudokuBoard } from '@/gameKit/utils/boardModel.utils'
import { COLOUR_THEMES, THEMES } from '@/theme/themes/registry'
import { BoardLines } from './BoardLines'

const board = boardEdges(sudokuBoard(2, 3))
const value = { value: 0 } as SharedValue<number>
const reveal = { clock: value, resultsAt: value, still: false, wallsAt: () => 0.5 }

it('swaps the canvas of a reveal for views when the reveal ends', () => {
  const { rerender } = render(<BoardLines board={board} width={124} height={124} reveal={reveal} />)
  expect(screen.getAllByTestId('skia-path')).toHaveLength(2)
  expect(screen.queryByTestId('board-line-wall')).toBeNull()
  rerender(<BoardLines board={board} width={124} height={124} />)
  expect(screen.queryByTestId('skia-path')).toBeNull()
  expect(screen.getAllByTestId('board-line-wall').length).toBeGreaterThan(0)
  expect(screen.getByTestId('board-line-frame')).toBeTruthy()
})

const styleOf = (testID: string) => screen.getAllByTestId(testID).map((line) => StyleSheet.flatten(line.props.style))
const narrowest = (testID: string) => Math.min(...styleOf(testID).map(({ width }) => width as number))

// A sudoku of 6 x 6 cells with boxes of 2 x 3 has one wall down and two walls across. The wall down crosses both.
it('runs the walls through each other when their colour is opaque, and stops them when it is not', () => {
  const { frame } = THEMES.cobalt.components.grid
  const colours = { line: frame, wall: frame }
  const { rerender } = render(<BoardLines board={board} width={244} height={244} cell={40} colours={colours} />)
  expect(styleOf('board-line-wall')).toHaveLength(3)
  const translucent = { ...colours, wall: THEMES.cobalt.components.finishCard.boxLine }
  rerender(<BoardLines board={board} width={244} height={244} cell={40} colours={translucent} />)
  expect(styleOf('board-line-wall')).toHaveLength(5)
})

it.each([
  { cell: 40, wall: 2, line: 1 },
  { cell: 15, wall: 1, line: 0.5 },
])('draws walls of $wall points and lines of $line at a cell of $cell points', ({ cell, wall, line }) => {
  jest.spyOn(PixelRatio, 'get').mockReturnValue(2)
  render(<BoardLines board={board} width={6 * cell + 4} height={6 * cell + 4} cell={cell} />)
  expect(narrowest('board-line-wall')).toBe(wall)
  expect(narrowest('board-line-thin')).toBe(line)
  jest.restoreAllMocks()
})

// The lines may overlap only in an opaque colour. A translucent grid colour would bring the seams back.
it('has opaque game grid colours in every theme', () => {
  for (const theme of [...Object.values(THEMES), ...Object.values(COLOUR_THEMES)]) {
    const { frame, boxLine, cellLine } = theme.components.grid
    expect([frame, boxLine, cellLine].filter((colour) => !isOpaque(colour))).toEqual([])
  }
})
