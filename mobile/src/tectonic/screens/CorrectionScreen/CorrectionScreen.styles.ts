import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  screen: { flex: 1 },
  // The transition draws the background under the screen, so the screen fills only in the review.
  filled: { backgroundColor: theme.colors.background },
  // The place of the board comes from the layout. The board sits in the middle of it.
  board: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
}))
