import { act, render, renderHook, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { DEFAULT_ASSISTS, type AssistName } from '@/sudoku/constants/assists.constants'
import { layOutGrid } from '@/sudoku/grid.testkit'
import { useAssists } from '@/sudoku/hooks/useAssists'
import { cobalt } from '@/theme/themes/cobalt'
import { AssistPreview } from './AssistPreview'

// VoiceOver skips the preview, so every query must include hidden elements.
const hidden = { includeHiddenElements: true }
const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, hidden).props.style)
const shadeOf = (cell: number) => flat(`cell-${cell}-shade`).backgroundColor
const baseOf = (cell: number) => flat(`cell-${cell}`).backgroundColor
const colours = cobalt.components.cell

// The store is one module value for the whole test file, so each test turns every assist on again.
afterEach(async () => {
  const { result, unmount } = renderHook(() => useAssists())
  const names = Object.keys(DEFAULT_ASSISTS) as AssistName[]
  await act(async () => {
    names.forEach((name) => result.current.setAssist(name, true))
  })
  unmount()
})

it('draws the real grid with the shades of the canvas', () => {
  render(<AssistPreview />)
  layOutGrid()
  expect(screen.getAllByTestId(/^cell-\d+$/, hidden)).toHaveLength(81)
  // The selected cell keeps the peer shade of its row. The tile of the grid slides over it.
  expect(shadeOf(39)).toBe(colours.peer)
  expect(screen.getByTestId('cell-39-tile', hidden)).toBeTruthy()
  expect(shadeOf(36)).toBe(colours.peer)
  expect(shadeOf(5)).toBe(colours.same)
  expect(flat('cell-54-conflict').backgroundColor).toBe(colours.conflictFill)
})

it('follows a switch at once', async () => {
  // The hook comes first: each render points screen at its own tree.
  const { result } = renderHook(() => useAssists())
  render(<AssistPreview />)
  layOutGrid()
  // Cell 31 is in the box of cell 39, not in its row or column, and holds no 8.
  await act(async () => result.current.setAssist('box', false))
  expect(screen.queryByTestId('cell-31-shade', hidden)).toBeNull()
  expect(baseOf(31)).toBe(colours.fill)
})

it('cannot be tapped and VoiceOver skips it', () => {
  render(<AssistPreview />)
  layOutGrid()
  expect(screen.queryAllByRole('button', hidden)).toHaveLength(0)
  expect(screen.getByTestId('grid', hidden).props.accessibilityElementsHidden).toBe(true)
})

it('has the 180 pt size of the canvas', () => {
  render(<AssistPreview />)
  layOutGrid()
  expect(StyleSheet.flatten(screen.getByTestId('assist-preview', hidden).props.style)).toMatchObject({
    width: 180,
    height: 180,
  })
})

it('draws no pulse', () => {
  render(<AssistPreview />)
  layOutGrid()
  expect(screen.queryAllByTestId(/^cell-\d+-wave$/, hidden)).toHaveLength(0)
})
