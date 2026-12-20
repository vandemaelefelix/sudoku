import { StyleSheet } from 'react-native-unistyles'
import { cellDigitMetrics, roleFont } from '@/theme/typography'
import { CARD_FRAME } from './CardGrid.constants'

export const styles = StyleSheet.create((theme) => ({
  // The frame is the fill and the padding of the grid: a canvas over the cells draws the walls and lines.
  grid: (width: number, height: number) => ({
    alignSelf: 'center' as const,
    width,
    height,
    padding: CARD_FRAME,
    backgroundColor: theme.components.grid.frame,
    borderRadius: theme.shape.radius.sm,
    overflow: 'hidden' as const,
  }),
  row: { flexDirection: 'row' as const },
  cell: (size: number, tint: number) => ({
    width: size,
    height: size,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.components.cell.regionTints[tint],
  }),
  given: { ...roleFont(theme.type.given), ...cellDigitMetrics(12), color: theme.components.cell.given },
  entry: { ...roleFont(theme.type.entry), ...cellDigitMetrics(12), color: theme.components.cell.entry },
}))
