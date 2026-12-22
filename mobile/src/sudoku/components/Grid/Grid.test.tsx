import { fireEvent, render, screen, within } from '@testing-library/react-native'
import { Pressable, StyleSheet } from 'react-native'
import { DisplayGameProvider } from '@/sudoku/components/DisplayGameProvider'
import { GameProvider } from '@/sudoku/components/GameProvider'
import { useGameActions } from '@/sudoku/hooks/useGameActions'
import { GRID_SIDE, layOutGrid } from '@/sudoku/grid.testkit'
import { sampleStart } from '@/sudoku/utils/sample.utils'
import { sampleGameAfter } from '@/sudoku/sample.testkit'
import { cobalt } from '@/theme/themes/cobalt'
import { boardEdges, sudokuBoard } from '@/gameKit/utils/boardModel.utils'
import { Grid } from './Grid'

const hidden = { includeHiddenElements: true }

const renderGrid = () => {
  render(
    <GameProvider start={sampleStart()}>
      <Grid />
    </GameProvider>,
  )
  layOutGrid()
}

it('draws 81 cells through the board grid, with the box walls from the model', () => {
  renderGrid()
  expect(screen.getAllByTestId(/^cell-\d+$/)).toHaveLength(81)
  // The lines of the 9 x 9 model run in one canvas, not in nested box views.
  expect(screen.queryAllByTestId(/^box-\d$/)).toHaveLength(0)
  expect(screen.getByTestId('tectonic-board-lines')).toBeTruthy()
  const { thick } = boardEdges(sudokuBoard())
  // Two vertical and two horizontal box walls, each 9 cells long.
  expect(thick.filter(Boolean)).toHaveLength(4 * 9)
})

it('draws equal square cells in rows, with no gap', () => {
  renderGrid()
  const first = StyleSheet.flatten(screen.getByTestId('cell-0').props.style)
  const last = StyleSheet.flatten(screen.getByTestId('cell-80').props.style)
  // The frame is 2 x outer wide, so each of the 9 columns is (GRID_SIDE - 4) / 9.
  expect(first).toMatchObject({ width: (GRID_SIDE - 4) / 9, height: (GRID_SIDE - 4) / 9 })
  expect(last).toEqual(first)
})

it('selects a cell on a tap', () => {
  renderGrid()
  // Cell 36 is in the row of cell 40, so it takes the peer shade once cell 40 is selected.
  expect(screen.queryByTestId('cell-36-shade')).toBeNull()
  fireEvent.press(screen.getByTestId('cell-40'))
  expect(StyleSheet.flatten(screen.getByTestId('cell-36-shade').props.style)).toMatchObject({
    backgroundColor: cobalt.components.cell.peer,
    opacity: 1,
  })
})

it('shows a board that cannot be tapped and that VoiceOver skips', () => {
  const board = sampleGameAfter({ type: 'select', cell: 40 })
  render(
    <DisplayGameProvider board={board}>
      <Grid interactive={false} digitSize="small" />
    </DisplayGameProvider>,
  )
  layOutGrid()
  expect(screen.getAllByTestId(/^cell-\d+$/, hidden)).toHaveLength(81)
  expect(screen.queryAllByRole('button', hidden)).toHaveLength(0)
  expect(screen.queryAllByTestId(/^cell-\d+-wave$/, hidden)).toHaveLength(0)
  expect(screen.getByTestId('grid', hidden).props.accessibilityElementsHidden).toBe(true)
})

it('keeps the game grid open to VoiceOver by default', () => {
  render(
    <GameProvider start={sampleStart()}>
      <Grid />
    </GameProvider>,
  )
  layOutGrid()
  expect(screen.getByTestId('grid').props.accessibilityElementsHidden).toBe(false)
  expect(screen.getAllByRole('button')).toHaveLength(81)
  expect(screen.getAllByTestId(/^cell-\d+-wave$/)).toHaveLength(81)
})

function Moves() {
  const { select, digit, undo, hint, hintCard, pause } = useGameActions()
  return (
    <>
      <Pressable
        testID="wrong"
        onPress={() => {
          select(2)
          digit(5)
        }}
      />
      <Pressable testID="undo" onPress={undo} />
      <Pressable testID="hint" onPress={hint} />
      <Pressable testID="pause" onPress={pause} />
      <Pressable
        testID="fill"
        onPress={() => {
          hint()
          hintCard('hintAnswer')
          hintCard('hintFill')
        }}
      />
    </>
  )
}

const renderWithMoves = () => {
  render(
    <GameProvider start={sampleStart()}>
      <Grid />
      <Moves />
    </GameProvider>,
  )
  layOutGrid()
}

describe('the mark of the last move', () => {
  it('glows on the cell that a hint fills', () => {
    renderWithMoves()
    fireEvent.press(screen.getByTestId('fill'))
    expect(screen.getAllByTestId(/^cell-\d+-flash-hint$/)).toHaveLength(1)
  })

  it('flashes the cell that an undo restored, and the flash leaves with the next move', () => {
    renderWithMoves()
    fireEvent.press(screen.getByTestId('wrong'))
    expect(screen.queryByTestId(/^cell-\d+-flash-/)).toBeNull()
    fireEvent.press(screen.getByTestId('undo'))
    expect(within(screen.getByTestId('cell-2')).getByTestId('cell-2-flash-undo')).toBeTruthy()
    fireEvent.press(screen.getByTestId('fill'))
    expect(screen.queryByTestId('cell-2-flash-undo')).toBeNull()
  })
})

describe('the hint fills (ADR-032)', () => {
  it('fills the nine cells of the focus unit on the look rung, and nothing else', () => {
    renderWithMoves()
    fireEvent.press(screen.getByTestId('hint'))
    expect(screen.getAllByTestId(/^cell-\d+-hint-focus$/)).toHaveLength(9)
    expect(screen.queryAllByTestId(/^cell-\d+-hint-(pattern|target)$/)).toHaveLength(0)
  })
})

describe('the selection tile (ADR-026)', () => {
  it('gives every cell a part of the one tile, so it can slide across the grid', () => {
    renderWithMoves()
    expect(screen.getAllByTestId(/^cell-\d+-tile$/)).toHaveLength(81)
  })
})
