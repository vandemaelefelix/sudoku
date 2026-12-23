import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  board: { flex: 1, alignItems: 'center', justifyContent: 'center', marginVertical: theme.space.sm },
  // The zoomed board runs on behind the header, the caption and the dock. They draw over it.
  underChrome: { zIndex: -1 },
}))
