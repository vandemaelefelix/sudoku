import { fireEvent, render, screen } from '@testing-library/react-native'
import { boardEdges, sudokuBoard } from '@/gameKit/utils/boardModel.utils'
import { LoadingBoard } from './LoadingBoard'

const measure = (width: number, height: number) =>
  fireEvent(screen.getByTestId('loading-space'), 'layout', { nativeEvent: { layout: { width, height } } })

it('draws the empty grid at the largest size that fits, with its lines', () => {
  render(<LoadingBoard testID="loading" rows={9} cols={9} edges={boardEdges(sudokuBoard())} />)
  measure(360, 500)
  expect(screen.getByTestId('loading-grid')).toHaveStyle({ width: 360, height: 360 })
  expect(screen.getByTestId('board-line-frame')).toBeTruthy()
  expect(screen.getAllByTestId('board-line-wall').length).toBeGreaterThan(0)
})

it('draws a blank board without lines when the size of the puzzle is not known', () => {
  render(<LoadingBoard testID="loading" rows={8} cols={7} />)
  measure(350, 800)
  expect(screen.getByTestId('loading-grid')).toHaveStyle({ width: 350 })
  expect(screen.queryByTestId('board-line-wall')).toBeNull()
})

it('draws no grid before the space is known', () => {
  render(<LoadingBoard testID="loading" rows={9} cols={9} />)
  expect(screen.queryByTestId('loading-grid')).toBeNull()
})
