import { fireEvent, render, screen } from '@testing-library/react-native'
import type { ComponentProps } from 'react'
import { PixelRatio, StyleSheet } from 'react-native'
import { boardEdges, sudokuBoard } from '@/gameKit/utils/boardModel.utils'
import type { CellView } from '@/gameKit/utils/cellView.utils'
import { BoardGrid } from './BoardGrid'

const mockSeen = { cells: 0, lines: false }

jest.mock('@/gameKit/components/BoardCell', () => {
  const { createElement, memo } = jest.requireActual<typeof import('react')>('react')
  const actual = jest.requireActual<typeof import('@/gameKit/components/BoardCell')>('@/gameKit/components/BoardCell')
  return {
    BoardCell: memo((props: ComponentProps<typeof actual.BoardCell>) => {
      mockSeen.cells += 1
      return createElement(actual.BoardCell, props)
    }),
  }
})

jest.mock('@/gameKit/components/BoardLines', () => {
  const actual = jest.requireActual<typeof import('@/gameKit/components/BoardLines')>('@/gameKit/components/BoardLines')
  const { createElement } = jest.requireActual<typeof import('react')>('react')
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  return {
    BoardLines: (props: ComponentProps<typeof actual.BoardLines>) =>
      mockSeen.lines ? createElement(actual.BoardLines, props) : createElement(View, { testID: 'lines-stub' }),
  }
})

const model = sudokuBoard(2, 3)
const plain: CellView = {
  digit: 0,
  digitStyle: 'entry',
  notes: '',
  fill: 'plain',
  shade: 'none',
  selected: false,
  hintFill: 'none',
}
const views = Array.from({ length: 36 }, (_, cell): CellView => ({ ...plain, digit: cell === 4 ? 5 : 0 }))
const look = { shadeOpacity: 1 }
const props = {
  model,
  views,
  look,
  label: () => 'cell',
  onSelect: jest.fn(),
  testIDPrefix: 'cell',
}

beforeEach(() => {
  mockSeen.cells = 0
  mockSeen.lines = false
})

it('draws rows x cols equal square cells in a grid of a fixed width', () => {
  render(<BoardGrid {...props} width={190} />)
  // The frame is 2 x outer wide, so each of the 6 columns is (190 - 2 outer) / 6.
  const first = StyleSheet.flatten(screen.getByTestId('cell-0').props.style)
  expect(first.width).toBe(first.height)
  expect(first.width).toBeGreaterThan(29)
  expect(screen.getAllByTestId(/^cell-\d+$/)).toHaveLength(36)
  expect(StyleSheet.flatten(screen.getByTestId('board-grid').props.style).width).toBe(190)
})

it('measures itself without a width, and draws no cell before it has one', () => {
  render(<BoardGrid {...props} />)
  expect(screen.queryAllByTestId(/^cell-\d+$/)).toHaveLength(0)
  fireEvent(screen.getByTestId('board-grid'), 'layout', { nativeEvent: { layout: { width: 190, height: 190 } } })
  expect(screen.getAllByTestId(/^cell-\d+$/)).toHaveLength(36)
})

it('draws no lines on a bare grid', () => {
  render(<BoardGrid {...props} width={190} bare />)
  expect(screen.queryByTestId('lines-stub')).toBeNull()
})

it('draws the lines as views, so they stay sharp under a zoom', () => {
  mockSeen.lines = true
  render(<BoardGrid {...props} width={190} />)
  expect(screen.queryByTestId('skia-path')).toBeNull()
  expect(screen.getAllByTestId('board-line-thin').length).toBeGreaterThan(0)
  expect(screen.getAllByTestId('board-line-wall').length).toBeGreaterThan(0)
  // The frame of the grid is a view of the grid, so the lines draw none.
  expect(screen.queryByTestId('board-line-frame')).toBeNull()
})

it('passes the mark to its cell only', () => {
  render(<BoardGrid {...props} width={190} mark={{ id: 1, cell: 4, kind: 'hint' }} />)
  expect(screen.getByTestId('cell-4-flash-hint')).toBeTruthy()
  expect(screen.getAllByTestId(/-flash-/)).toHaveLength(1)
})

it('takes no tap on a display look', () => {
  const onSelect = jest.fn()
  render(<BoardGrid {...props} onSelect={onSelect} width={190} look={{ shadeOpacity: 1, display: true }} />)
  fireEvent.press(screen.getByTestId('cell-0', { includeHiddenElements: true }))
  expect(onSelect).not.toHaveBeenCalled()
})

describe('a theme switch (ADR-037)', () => {
  const unistyles = jest.requireMock<typeof import('react-native-unistyles')>('react-native-unistyles')

  // The Jest mock of Unistyles cannot switch a theme and notify subscribers. This test proves what decides the render
  // count instead: which parts of the grid subscribe to the theme at all.
  it('has no theme subscriber among the grid and its cells', () => {
    const theming = jest.spyOn(unistyles, 'useUnistyles')
    render(
      <BoardGrid
        {...props}
        width={190}
        views={views.map((view, cell) => ({ ...view, shade: cell === 1 ? 'peer' : 'none' }))}
      />,
    )
    expect(theming).not.toHaveBeenCalled()
    theming.mockRestore()
  })

  it('has the lines layer as its one subscriber', () => {
    mockSeen.lines = true
    const theming = jest.spyOn(unistyles, 'useUnistyles')
    render(<BoardGrid {...props} width={190} />)
    expect(theming).toHaveBeenCalled()
    expect(screen.getAllByTestId('tectonic-board-lines')).toHaveLength(1)
    theming.mockRestore()
  })

  it('renders no cell again when the grid renders again with the same views', () => {
    mockSeen.lines = true
    const { rerender } = render(<BoardGrid {...props} width={190} />)
    mockSeen.cells = 0
    const edges = boardEdges(model)
    rerender(<BoardGrid {...props} width={190} edges={edges} />)
    expect(mockSeen.cells).toBe(0)
  })
})

it('reports the cell size to the selection tile when it changes', () => {
  const onCellSize = jest.fn()
  render(<BoardGrid {...props} onCellSize={onCellSize} />)
  expect(onCellSize).toHaveBeenLastCalledWith(0)
  fireEvent(screen.getByTestId('board-grid'), 'layout', { nativeEvent: { layout: { width: 190, height: 190 } } })
  // The frame is 2 x outer wide, so each of the 6 columns is (190 - 2 outer) / 6.
  const first = StyleSheet.flatten(screen.getByTestId('cell-0').props.style)
  expect(onCellSize).toHaveBeenLastCalledWith(first.width)
})

it('animates no cell of a large board', () => {
  const wave = { delays: { get: () => [] }, elapsed: { get: () => 0 }, look: { get: () => ({}) } } as never
  const large = sudokuBoard(3, 4)
  const views12 = Array.from({ length: 144 }, (_, cell): CellView => ({ ...plain, digit: 1, selected: cell === 4 }))
  render(<BoardGrid {...props} model={large} views={views12} width={400} pulse={wave} />)
  expect(screen.queryAllByTestId(/-wave$/)).toHaveLength(0)
  expect(screen.getAllByTestId(/-tile$/)).toHaveLength(1)
})

const narrowest = (testID: string) =>
  Math.min(...screen.getAllByTestId(testID, { includeHiddenElements: true }).map((view) => view.props.style.width))

// A display board has small cells for lack of room, not because the grid is big.
it.each([
  { display: false, wall: 1, line: 0.5 },
  { display: true, wall: 2, line: 1 },
])('draws walls of $wall points and lines of $line on small cells, display $display', ({ display, wall, line }) => {
  jest.spyOn(PixelRatio, 'get').mockReturnValue(2)
  mockSeen.lines = true
  render(<BoardGrid {...props} look={{ ...look, display }} width={94} />)
  expect(narrowest('board-line-wall')).toBe(wall)
  expect(narrowest('board-line-thin')).toBe(line)
  jest.restoreAllMocks()
})
