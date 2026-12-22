import { StyleSheet } from 'react-native-unistyles'
import { cellDigitMetrics, roleFont } from '@/theme/typography'

// The board look takes its colours from the game grid. The card look takes them from the finish card, whose fill is a gradient.
export const styles = StyleSheet.create((theme) => ({
  // The frame is the padding of the grid. On the board look it is also the fill, and a canvas over the cells draws the walls and lines.
  grid: (width: number, height: number, frame: number, card: boolean) => ({
    alignSelf: 'center' as const,
    width,
    height,
    padding: frame,
    ...(card ? {} : { backgroundColor: theme.components.grid.frame }),
    borderRadius: theme.shape.radius.sm,
    overflow: 'hidden' as const,
  }),
  row: { flexDirection: 'row' as const },
  cell: (size: number, tint: number | undefined) => ({
    width: size,
    height: size,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    ...(tint === undefined ? {} : { backgroundColor: theme.components.cell.regionTints[tint] }),
  }),
  given: (size: number, card: boolean) => ({
    ...roleFont(theme.type.given),
    ...cellDigitMetrics(size),
    color: card ? theme.components.finishCard.given : theme.components.cell.given,
  }),
  entry: (size: number, card: boolean) => ({
    ...roleFont(theme.type.entry),
    ...cellDigitMetrics(size),
    color: card ? theme.components.finishCard.entry : theme.components.cell.entry,
  }),
}))
