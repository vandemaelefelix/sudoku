import { StyleSheet } from 'react-native-unistyles'
import { cellDigitMetrics, cellNoteMetrics, roleFont } from '@/theme/typography'

// The edge is a wall between two regions, a line inside one, or none at the frame (see CellView).
type Edge = 'none' | 'line' | 'wall'

// One key per digit state, not Unistyles variants: the Jest mock of Unistyles drops variants.
export const styles = StyleSheet.create((theme) => {
  const line = (edge: Edge) =>
    edge === 'wall' ? theme.shape.gridLine.box : edge === 'line' ? theme.shape.gridLine.cell : 0
  const colour = (edge: Edge) => (edge === 'wall' ? theme.components.grid.frame : theme.components.grid.cellLine)
  return {
    // The tint fills the cell. The walls and lines are the right and bottom borders of the cell (TF-10).
    cell: (size: number, tint: number, right: Edge, bottom: Edge) => ({
      width: size,
      height: size,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      backgroundColor: theme.components.cell.regionTints[tint],
      borderRightWidth: line(right),
      borderRightColor: colour(right),
      borderBottomWidth: line(bottom),
      borderBottomColor: colour(bottom),
    }),
    overlay: { position: 'absolute' as const, inset: 0, pointerEvents: 'none' as const },
    peer: { backgroundColor: theme.components.cell.peer },
    same: { backgroundColor: theme.components.cell.same },
    selected: { backgroundColor: theme.components.cell.selectedTile },
    hintFocusFill: { backgroundColor: theme.components.cell.hintFocusFill },
    hintPatternFill: { backgroundColor: theme.components.cell.hintPatternFill },
    hintTargetFill: { backgroundColor: theme.components.cell.hintTargetFill },
    conflict: { backgroundColor: theme.components.cell.conflictFill },
    wave: {
      position: 'absolute' as const,
      inset: 0,
      pointerEvents: 'none' as const,
      backgroundColor: theme.colors.accent,
    },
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
    notes: {
      position: 'absolute' as const,
      top: theme.size.noteInset,
      right: theme.size.noteInset,
      bottom: theme.size.noteInset,
      left: theme.size.noteInset,
      flexDirection: 'row' as const,
      flexWrap: 'wrap' as const,
    },
    noteSlot: {
      width: '33.33%' as const,
      height: '33.33%' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    note: {
      ...roleFont(theme.type.note),
      ...cellNoteMetrics(theme.type.note.scale),
      color: theme.components.cell.note,
    },
    noteSelected: { color: theme.components.cell.selectedNote },
  }
})
