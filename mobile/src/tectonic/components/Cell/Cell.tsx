import { memo } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { easeOut } from '@/utils/motion.utils'
import { HINT_FADE_MS } from '@/tectonic/constants/hint.constants'
import { ConflictHatch } from '@/gameKit/components/ConflictHatch'
import { CellPulse } from './CellPulse'
import type { CellView } from '@/tectonic/utils/cell.utils'
import { ASSIST_SHADE_OPACITY } from '@/tectonic/constants/assists.constants'
import { cellDigitMetrics, cellNoteMetrics, fittedDigitSize, fittedNoteSize } from '@/theme/typography'
import { NOTE_PLACES } from './Cell.constants'
import { styles } from './Cell.styles'

// A hint role fades in and out. A layout animation follows the system setting, so with Reduce Motion a role shows at once.
const ROLE_IN = FadeIn.duration(HINT_FADE_MS).easing(easeOut)
const ROLE_OUT = FadeOut.duration(HINT_FADE_MS).easing(easeOut)
const HINT_FILL_STYLE = { focus: 'hintFocusFill', pattern: 'hintPatternFill', target: 'hintTargetFill' } as const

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
  hintFill,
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
      {hintFill !== 'none' && (
        <Animated.View
          key={hintFill}
          testID={`tectonic-cell-${cell}-hint-${hintFill}`}
          entering={ROLE_IN}
          exiting={ROLE_OUT}
          style={[styles.overlay, styles[HINT_FILL_STYLE[hintFill]]]}
        />
      )}
      {fill === 'conflict' && (
        <View testID={`tectonic-cell-${cell}-conflict`} style={[styles.overlay, styles.conflict]} />
      )}
      {fill === 'conflict' && <ConflictHatch testID="tectonic-conflict-hatch" />}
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
                  style={[
                    styles.note,
                    cellNoteMetrics(fittedNoteSize(size, styles.note.fontSize)),
                    selected && styles.noteSelected,
                  ]}
                >
                  {place}
                </Text>
              )}
            </View>
          ))}
        </View>
      )}
      {digit !== 0 && (
        <Text
          allowFontScaling={false}
          style={[styles[digitStyle], cellDigitMetrics(fittedDigitSize(size, styles[digitStyle].fontSize))]}
        >
          {digit}
        </Text>
      )}
    </Pressable>
  )
})
