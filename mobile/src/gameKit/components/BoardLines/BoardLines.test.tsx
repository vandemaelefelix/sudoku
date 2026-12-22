import { render, screen } from '@testing-library/react-native'
import type { SharedValue } from 'react-native-reanimated'
import { boardEdges, sudokuBoard } from '@/gameKit/utils/boardModel.utils'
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
