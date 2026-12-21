import { fireEvent, screen } from '@testing-library/react-native'

/** The width that the grid gets in a test. The cells are (SIDE - 2 outer) / 9 wide. */
export const GRID_SIDE = 358

/** The game grid measures itself and draws no cell before it has a width. This gives it one. */
export function layOutGrid() {
  fireEvent(screen.getByTestId('grid', { includeHiddenElements: true }), 'layout', {
    nativeEvent: { layout: { width: GRID_SIDE, height: GRID_SIDE } },
  })
}
