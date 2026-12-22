import { StyleSheet } from 'react-native-unistyles'
import { cellDigitMetrics, cellNoteMetrics, roleFont } from '@/theme/typography'

// One key per digit state, not Unistyles variants: the Jest mock of Unistyles drops variants.
export const styles = StyleSheet.create((theme) => {
  return {
    // The base fill: the region tint, or the plain fill when the view has no tint. A tint of -1 draws nothing.
    // A canvas over the cells draws the walls and lines (TF-10).
    cell: (size: number, tint: number | undefined) => ({
      width: size,
      height: size,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      backgroundColor: tint === undefined ? theme.components.cell.fill : theme.components.cell.regionTints[tint],
    }),
    // The check ring lies over the digit. inset: points between the cell edge and the ring. radius: the corner, when the theme draws no circle.
    ring: (inset: number, radius: number | undefined) => ({
      position: 'absolute' as const,
      top: inset,
      right: inset,
      bottom: inset,
      left: inset,
      pointerEvents: 'none' as const,
      borderWidth: theme.shape.stroke.dot,
      borderStyle: 'dashed' as const,
      // A pill radius makes a circle of the square ring.
      borderRadius: theme.components.checkRing.round ? theme.shape.radius.pill : (radius ?? theme.shape.radius.sm),
      borderColor: theme.components.checkRing.color,
    }),
    // The ring of a strong hint target. Its sizes follow the cell, because a zoomed board scales them.
    spot: (size: number) => ({
      position: 'absolute' as const,
      inset: size * 0.06,
      borderRadius: theme.shape.radius.pill,
      borderWidth: size * 0.1,
      borderColor: theme.components.cell.hintSupport,
    }),
    ringOpen: { borderWidth: theme.shape.stroke.ring, borderStyle: 'solid' as const },
    warn: { backgroundColor: theme.colors.warningSurface },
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
    // A small cell uses the note size for its digits, as in the canvas preview.
    givenSmall: {
      ...roleFont(theme.type.given),
      ...cellDigitMetrics(theme.type.note.scale),
      color: theme.components.cell.given,
    },
    entrySmall: {
      ...roleFont(theme.type.entry),
      ...cellDigitMetrics(theme.type.note.scale),
      color: theme.components.cell.entry,
    },
    wrongSmall: {
      ...roleFont(theme.type.entry),
      ...cellDigitMetrics(theme.type.note.scale),
      color: theme.components.cell.conflict,
    },
    // A scaled digit has the size of the cell and no cap: the correction screen sets it from the type scale of the theme.
    scaledDigit: (size: number, fontSize: number) => ({
      width: size,
      height: size,
      fontSize,
      lineHeight: size,
      textAlign: 'center' as const,
      fontVariant: ['tabular-nums' as const],
      includeFontPadding: true,
      paddingHorizontal: 0,
      textAlignVertical: 'auto' as const,
    }),
    badDigit: { color: theme.components.cell.conflict },
    // The solution takes the face of the givens, so the full grid reads as one set of digits.
    solution: {
      ...roleFont(theme.type.given),
      position: 'absolute' as const,
      color: theme.colors.textMuted,
      opacity: 0.6,
    },
    // The note role and the note corner: a hint reads as a small note of the solution, never as a digit of the player.
    corner: {
      ...roleFont(theme.type.note),
      position: 'absolute' as const,
      top: theme.size.noteInset,
      right: theme.size.noteInset,
      color: theme.colors.textMuted,
    },
    badge: {
      ...roleFont(theme.type.eyebrow),
      position: 'absolute' as const,
      fontSize: 8,
      color: theme.colors.textMuted,
    },
    badgeLow: { color: theme.colors.warningText },
    accent: { color: theme.components.cell.hintSupport },
    ghost: {
      ...roleFont(theme.type.entry),
      ...cellDigitMetrics(theme.type.entry.scale),
      color: theme.components.cell.hintGhost,
      opacity: theme.components.cell.hintGhostOpacity,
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
    noteStrike: {
      position: 'absolute' as const,
      left: '12%' as const,
      right: '12%' as const,
      height: theme.components.cell.hintStrikeWidth,
      backgroundColor: theme.components.cell.hintStrike,
      transform: [{ rotate: '-35deg' }],
    },
  }
})
