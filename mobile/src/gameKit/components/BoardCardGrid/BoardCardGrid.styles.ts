import { StyleSheet } from 'react-native-unistyles'
import { cellDigitMetrics, roleFont } from '@/theme/typography'

// The colours come from the finish card, whose fill is a gradient: the grid and its cells draw no fill.
export const styles = StyleSheet.create((theme) => ({
  // The frame is the padding of the grid. A canvas over the cells draws the walls and lines.
  grid: (width: number, height: number, frame: number) => ({
    alignSelf: 'center' as const,
    width,
    height,
    padding: frame,
    borderRadius: theme.shape.radius.sm,
    overflow: 'hidden' as const,
  }),
  row: { flexDirection: 'row' as const },
  cell: (size: number) => ({
    width: size,
    height: size,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  }),
  given: (size: number) => ({
    ...roleFont(theme.type.given),
    ...cellDigitMetrics(size),
    color: theme.components.finishCard.given,
  }),
  entry: (size: number) => ({
    ...roleFont(theme.type.entry),
    ...cellDigitMetrics(size),
    color: theme.components.finishCard.entry,
  }),
}))
