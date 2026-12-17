import { StyleSheet } from 'react-native'
import { cobalt } from '@/theme/themes/cobalt'
import { styles } from './Dock.styles'

// A Jest render cannot measure layout, so this guards the rule and the phone shows the result.
it('keeps the dock as tall as the Sudoku dock, so the hint card has room for the rung text', () => {
  const { size, space } = cobalt
  expect(StyleSheet.flatten(styles.dock).minHeight).toBe(size.tool + 2 * size.key.height + space.md + space.sm)
})
