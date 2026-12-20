import { DEFAULT_ASSISTS } from '@/sudoku/constants/assists.constants'
import { cellViews } from '@/sudoku/utils/cell.utils'
import { previewBoard } from './assistPreview.utils'

it('selects cell 39 of a game in play', () => {
  const board = previewBoard()
  expect(board.selected).toBe(39)
  expect(board.status).toBe('playing')
})

it('shows every shade of the canvas with all assists on', () => {
  const views = cellViews(previewBoard(), DEFAULT_ASSISTS)
  expect(views[39]).toMatchObject({ shade: 'peer', selected: true })
  expect(views[36]?.shade).toBe('peer')
  expect(views[5]).toMatchObject({ digit: 8, shade: 'same' })
  expect(views[54]).toMatchObject({ digit: 6, digitStyle: 'wrong', fill: 'conflict' })
  expect(views[0]?.shade).toBe('none')
})
