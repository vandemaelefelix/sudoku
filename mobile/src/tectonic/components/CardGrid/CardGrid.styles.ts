import { StyleSheet } from 'react-native-unistyles'
import { cellDigitMetrics, roleFont } from '@/theme/typography'

type Edge = 'none' | 'line' | 'wall'

const widthOf = (edge: Edge) => (edge === 'wall' ? 1.5 : edge === 'line' ? 1 : 0)

export const styles = StyleSheet.create((theme) => {
  const colourOf = (edge: Edge) => (edge === 'wall' ? theme.components.grid.frame : theme.components.grid.cellLine)
  return {
    grid: (rows: number, cols: number) => {
      const side = theme.size.card.grid
      const scale = Math.min(side / cols, side / rows)
      return {
        alignSelf: 'center' as const,
        width: Math.round(cols * scale),
        height: Math.round(rows * scale),
        borderWidth: 1.5,
        borderColor: theme.components.grid.frame,
        borderRadius: theme.shape.radius.sm,
        overflow: 'hidden' as const,
      }
    },
    row: { flex: 1, flexDirection: 'row' as const },
    cell: (tint: number, right: Edge, bottom: Edge) => ({
      flex: 1,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      backgroundColor: theme.components.cell.regionTints[tint],
      borderRightWidth: widthOf(right),
      borderRightColor: colourOf(right),
      borderBottomWidth: widthOf(bottom),
      borderBottomColor: colourOf(bottom),
    }),
    given: { ...roleFont(theme.type.given), ...cellDigitMetrics(12), color: theme.components.cell.given },
    entry: { ...roleFont(theme.type.entry), ...cellDigitMetrics(12), color: theme.components.cell.entry },
  }
})
