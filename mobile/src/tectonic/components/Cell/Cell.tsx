import { memo } from 'react'
import { Pressable, Text, View } from 'react-native'
import { ConflictHatch } from '@/tectonic/components/ConflictHatch'
import { CellPulse } from './CellPulse'
import type { CellView } from '@/tectonic/utils/cell.utils'
import { ASSIST_SHADE_OPACITY } from '@/tectonic/constants/assists.constants'
import { DIGIT_SHARE, NOTE_PLACES, NOTE_SHARE } from './Cell.constants'
import { styles } from './Cell.styles'

// The tint shows through the shade. The style rule keeps constants out of the style files.
const SHADE_OPACITY = { opacity: ASSIST_SHADE_OPACITY }

type CellProps = CellView & {
  cell: number
  /** The side of the cell in points. */
  size: number
  label: string
  /** The id of the pulse that the cell shows, or 0 for none. A new id restarts the pulse. */
  pulse: number
  onSelect(cell: number): void
}

/** One cell. The props are primitives, plus onSelect, which keeps its identity: memo skips the cells that a move does not change. */
export const Cell = memo(function Cell({
  cell,
  size,
  digit,
  digitStyle,
  notes,
  fill,
  selected,
  shade,
  tint,
  right,
  bottom,
  label,
  pulse,
  onSelect,
}: CellProps) {
  return (
    <Pressable
      testID={`tectonic-cell-${cell}`}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={() => onSelect(cell)}
      style={styles.cell(size, tint, right, bottom)}
    >
      {shade !== 'none' && (
        <View testID={`tectonic-cell-${cell}-shade`} style={[styles.overlay, styles[shade], SHADE_OPACITY]} />
      )}
      {fill === 'conflict' && (
        <View testID={`tectonic-cell-${cell}-conflict`} style={[styles.overlay, styles.conflict]} />
      )}
      {fill === 'conflict' && <ConflictHatch />}
      {pulse !== 0 && <CellPulse key={pulse} cell={cell} />}
      {selected && <View testID={`tectonic-cell-${cell}-tile`} style={[styles.overlay, styles.selected]} />}
      {digit === 0 && notes !== '' && (
        <View style={styles.notes} pointerEvents="none">
          {NOTE_PLACES.map((place) => (
            <View key={place} style={styles.noteSlot}>
              {notes.includes(place) && (
                <Text
                  testID={`tectonic-note-${place}`}
                  allowFontScaling={false}
                  style={[styles.note, { fontSize: Math.round(size * NOTE_SHARE) }, selected && styles.noteSelected]}
                >
                  {place}
                </Text>
              )}
            </View>
          ))}
        </View>
      )}
      {digit !== 0 && (
        <Text allowFontScaling={false} style={[styles[digitStyle], { fontSize: Math.round(size * DIGIT_SHARE) }]}>
          {digit}
        </Text>
      )}
    </Pressable>
  )
})
