import { StyleSheet } from 'react-native-unistyles'
import { cellDigitMetrics, roleFont } from '@/theme/typography'

// The same digit looks as the cells of the game grid (Cell.styles).
export const styles = StyleSheet.create((theme) => ({
  slot: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  given: {
    ...roleFont(theme.type.given),
    ...cellDigitMetrics(theme.type.given.scale),
    color: theme.components.cell.given,
  },
  entry: {
    ...roleFont(theme.type.entry),
    ...cellDigitMetrics(theme.type.entry.scale),
    color: theme.components.cell.entry,
  },
  wrong: {
    ...roleFont(theme.type.entry),
    ...cellDigitMetrics(theme.type.entry.scale),
    color: theme.components.cell.conflict,
  },
  badDigit: { color: theme.components.cell.conflict },
}))
