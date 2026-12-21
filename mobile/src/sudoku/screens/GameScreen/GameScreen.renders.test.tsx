import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useSyncExternalStore } from 'react'
import { layOutGrid } from '@/sudoku/grid.testkit'
import { sampleStart } from '@/sudoku/utils/sample.utils'
import { GameScreen } from './GameScreen'

const mockRenders = { grid: 0, cell: 0 }

jest.mock('@/sudoku/components/Grid', () => {
  const actual = jest.requireActual<typeof import('@/sudoku/components/Grid')>('@/sudoku/components/Grid')
  return {
    Grid: () => {
      mockRenders.grid += 1
      return actual.Grid()
    },
  }
})

jest.mock('@/gameKit/components/BoardCell', () => {
  const { createElement, memo } = jest.requireActual<typeof import('react')>('react')
  const actual = jest.requireActual<typeof import('@/gameKit/components/BoardCell')>('@/gameKit/components/BoardCell')
  return {
    BoardCell: memo((props: Parameters<typeof actual.BoardCell>[0]) => {
      mockRenders.cell += 1
      return createElement(actual.BoardCell, props)
    }),
  }
})

// The Unistyles mock never changes its theme. This store stands in for a theme switch: every useUnistyles caller re-renders.
const themeStore = { version: 0, listeners: new Set<() => void>() }
const unistyles = jest.requireMock<typeof import('react-native-unistyles')>('react-native-unistyles')
const mockedUseUnistyles = unistyles.useUnistyles

function switchTheme() {
  act(() => {
    themeStore.version += 1
    for (const listener of themeStore.listeners) listener()
  })
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.spyOn(unistyles, 'useUnistyles').mockImplementation(() => {
    useSyncExternalStore(
      (listener) => {
        themeStore.listeners.add(listener)
        return () => themeStore.listeners.delete(listener)
      },
      () => themeStore.version,
    )
    return mockedUseUnistyles()
  })
})

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

function renderScreen() {
  render(<GameScreen start={sampleStart()} onBack={jest.fn()} onRetry={jest.fn()} />)
  fireEvent(screen.getByTestId('board'), 'layout', { nativeEvent: { layout: { width: 358, height: 358 } } })
  layOutGrid()
  mockRenders.grid = 0
  mockRenders.cell = 0
}

it('renders the grid and the changed cells on a move, and nothing on a clock tick', () => {
  renderScreen()
  fireEvent.press(screen.getByTestId('cell-2'))
  expect(mockRenders.grid).toBe(1)
  expect(mockRenders.cell).toBeGreaterThan(0)
  expect(mockRenders.cell).toBeLessThan(81)
  const afterMove = { ...mockRenders }
  act(() => jest.advanceTimersByTime(3000))
  expect(screen.getByText('00:03')).toBeTruthy()
  expect(mockRenders).toEqual(afterMove)
})

it('renders nothing of the grid again on a theme switch', () => {
  renderScreen()
  fireEvent.press(screen.getByTestId('cell-2'))
  const afterMove = { ...mockRenders }
  expect(afterMove.cell).toBeGreaterThan(0)
  switchTheme()
  expect(mockRenders).toEqual(afterMove)
})
