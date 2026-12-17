import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  tileClip: { position: 'absolute', inset: 0, overflow: 'hidden' },
  tile: { position: 'absolute', inset: 0, backgroundColor: theme.components.cell.selectedTile },
}))
