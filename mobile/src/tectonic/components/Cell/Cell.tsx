import { memo } from 'react'
import { Pressable, Text, View } from 'react-native'
import { ConflictHatch } from '@/tectonic/components/ConflictHatch'
import type { CellView } from '@/tectonic/utils/cell.utils'
import { DIGIT_SHARE } from './Cell.constants'
import { styles } from './Cell.styles'

type CellProps = CellView & {
  cell: number
  /** The side of the cell in points. */
  size: number
  label: string
  onSelect(cell: number): void
}

/** One cell. The props are primitives, plus onSelect, which keeps its identity: memo skips the cells that a move does not change. */
export const Cell = memo(function Cell({
  cell,
  size,
  digit,
  digitStyle,
  fill,
  selected,
  tint,
  right,
  bottom,
  label,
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
      {fill === 'conflict' && (
        <View testID={`tectonic-cell-${cell}-conflict`} style={[styles.overlay, styles.conflict]} />
      )}
      {fill === 'conflict' && <ConflictHatch />}
      {selected && <View testID={`tectonic-cell-${cell}-tile`} style={[styles.overlay, styles.selected]} />}
      {digit !== 0 && (
        <Text allowFontScaling={false} style={[styles[digitStyle], { fontSize: Math.round(size * DIGIT_SHARE) }]}>
          {digit}
        </Text>
      )}
    </Pressable>
  )
})
