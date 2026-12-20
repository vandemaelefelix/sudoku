import { StyleSheet } from 'react-native-unistyles'

// The height of Sudoku's dock: the tool row and two rows of keys. The hint card fills the dock, and a Tectonic keypad has
// one row of keys at most, so without this floor the card has no room for the rung text.
export const styles = StyleSheet.create((theme) => ({
  dock: { minHeight: theme.size.tool + 2 * theme.size.key.height + theme.space.md + theme.space.sm },
}))
