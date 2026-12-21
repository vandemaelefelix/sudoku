import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import type { SharedValue } from 'react-native-reanimated'
import type { SelectionTile } from '@/gameKit/hooks/useSelectionTile'
import { TileLayer } from './TileLayer'

// A fixed stand-in for a shared value. The Reanimated mock runs each animated style once, at render.
const fixed = (value: number) => ({ value, get: () => value, set: jest.fn() }) as unknown as SharedValue<number>
const tileAt = (row: number, column: number, step: number): SelectionTile => ({
  row: fixed(row),
  column: fixed(column),
  step: fixed(step),
  shown: fixed(1),
})

const offsetOf = (cell: number, tile: SelectionTile) => {
  render(<TileLayer cell={cell} cols={9} tile={tile} testID="tile" />)
  const { transform } = StyleSheet.flatten(screen.getByTestId('tile').props.style)
  screen.unmount()
  return transform
}

it('moves the tile exactly one cell size for each cell step, also across a box line', () => {
  // The tile sits on column 3, row 4, the cell behind the first box wall. Cells 30 and 31 are row 3, columns 3 and 4.
  const step = 38.4
  const tile = tileAt(3, 3, step)
  expect(offsetOf(30, tile)).toEqual([{ translateX: 0 }, { translateY: 0 }])
  expect(offsetOf(29, tile)).toEqual([{ translateX: step }, { translateY: 0 }])
  expect(offsetOf(3, tile)).toEqual([{ translateX: 0 }, { translateY: 3 * step }])
})
