import { memo, useMemo } from 'react'
import { Pressable, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { CellFlash, MistakeShake } from '@/gameKit/components/CellEffects'
import { ConflictHatch } from '@/gameKit/components/ConflictHatch'
import { TileLayer } from '@/gameKit/components/TileLayer'
import type { Intro } from '@/gameKit/hooks/useGridIntro'
import type { SelectionTile } from '@/gameKit/hooks/useSelectionTile'
import { cellTestIDs, type CellView } from '@/gameKit/utils/cellView.utils'
import type { MarkKind } from '@/gameKit/utils/mark.utils'
import type { Pulse } from '@/hooks/usePulse'
import { cellDigitMetrics, cellNoteMetrics, fittedDigitSize, fittedNoteSize } from '@/theme/typography'
import { NOTE_PLACES } from './BoardCell.constants'
import { CellNotes, DisplayFill, PopText, RiseView, ROLE_IN, ROLE_OUT, WaveLayer } from './BoardCell.parts'
import { styles } from './BoardCell.styles'

const HINT_FILL_STYLE = { focus: 'hintFocusFill', pattern: 'hintPatternFill', target: 'hintTargetFill' } as const

type BoardCellProps = CellView & {
  cell: number
  /** The columns of the board. The intro diagonal and the selection tile use it. */
  cols: number
  /** The side of the cell in points. */
  size: number
  label: string
  /** Opacity of the shade layers, from the look of the board. */
  shadeOpacity: number
  digitSize?: 'full' | 'small'
  /** false: the cell only shows the board. No tap, no focus, no VoiceOver stop, and the shade cross-fades. */
  interactive?: boolean
  testIDPrefix: string
  pulse?: Pulse | undefined
  intro?: Intro | undefined
  tile?: SelectionTile | undefined
  markKind?: MarkKind | undefined
  markId?: number | undefined
  onSelect(cell: number): void
}

/**
 * One cell. The props are primitives, plus onSelect, pulse, intro and tile, which keep their identity: memo skips unchanged
 * cells. The cell reads no theme hook (ADR-015, ADR-037). Each optional layer is mounted only when it is on.
 */
export const BoardCell = memo(function BoardCell({
  cell,
  cols,
  size,
  digit,
  digitStyle,
  notes,
  fill,
  selected,
  shade,
  hintFill,
  tint,
  struckNotes = '',
  ghostDigit = 0,
  accentDigit = false,
  label,
  shadeOpacity,
  digitSize = 'full',
  interactive = true,
  testIDPrefix,
  pulse,
  intro,
  tile,
  markKind,
  markId,
  onSelect,
}: BoardCellProps) {
  const id = `${testIDPrefix}-${cell}`
  const { note: noteID, hatch: hatchID } = cellTestIDs(testIDPrefix)
  const diagonal = Math.floor(cell / cols) + (cell % cols)
  const small = digitSize === 'small'
  // The tint shows through the shade.
  const shadeOpacityStyle = useMemo(() => ({ opacity: shadeOpacity }), [shadeOpacity])
  const digitKey = small ? (`${digitStyle}Small` as const) : digitStyle
  const digitFit = small ? undefined : cellDigitMetrics(fittedDigitSize(size, styles[digitKey].fontSize))
  const digitView = digit !== 0 && (
    <RiseView intro={intro} diagonal={diagonal}>
      <PopText
        pulse={pulse}
        cell={cell}
        accent={accentDigit}
        style={[styles[digitKey], digitFit, accentDigit && styles.accent]}
      >
        {digit}
      </PopText>
    </RiseView>
  )
  const content = (
    <>
      {/* The conflict fill lies under the selection tile: the tile still marks a selected wrong cell, as the game did before the shared cell. */}
      {!interactive ? (
        <DisplayFill fillKey={fill === 'conflict' ? 'conflict' : 'none'} opacity={1} testID={`${id}-conflict`} />
      ) : (
        fill === 'conflict' && <View testID={`${id}-conflict`} style={[styles.overlay, styles.conflict]} />
      )}
      {!interactive ? (
        <DisplayFill fillKey={shade} opacity={shadeOpacity} testID={`${id}-shade`} />
      ) : (
        shade !== 'none' && <View testID={`${id}-shade`} style={[styles.overlay, styles[shade], shadeOpacityStyle]} />
      )}
      {tile ? (
        <TileLayer cell={cell} cols={cols} tile={tile} testID={`${id}-tile`} />
      ) : (
        selected && <View testID={`${id}-tile`} style={[styles.overlay, styles.selected]} />
      )}
      {hintFill !== 'none' && (
        <Animated.View
          key={hintFill}
          testID={`${id}-hint-${hintFill}`}
          entering={ROLE_IN}
          exiting={ROLE_OUT}
          style={[styles.overlay, styles[HINT_FILL_STYLE[hintFill]]]}
        />
      )}
      {fill === 'conflict' && <ConflictHatch testID={hatchID} />}
      {pulse && <WaveLayer pulse={pulse} cell={cell} testID={`${id}-wave`} />}
      {(markKind === 'hint' || markKind === 'undo') && (
        <CellFlash key={markId} kind={markKind} testIDPrefix={`${id}-flash`} />
      )}
      {markKind === 'mistake' && digitView ? <MistakeShake key={markId}>{digitView}</MistakeShake> : digitView}
      {digit === 0 && notes !== '' && !small && (
        <CellNotes
          notes={notes}
          struck={struckNotes}
          selected={selected}
          noteStyle={cellNoteMetrics(fittedNoteSize(size, styles.note.fontSize))}
          noteID={noteID}
          intro={intro}
          diagonal={diagonal}
          places={NOTE_PLACES}
        />
      )}
      {digit === 0 && ghostDigit !== 0 && !small && (
        <Animated.Text
          key={ghostDigit}
          allowFontScaling={false}
          entering={ROLE_IN}
          exiting={ROLE_OUT}
          style={[styles.ghost, cellDigitMetrics(fittedDigitSize(size, styles.ghost.fontSize))]}
        >
          {ghostDigit}
        </Animated.Text>
      )}
    </>
  )
  if (!interactive) {
    return (
      <View testID={id} style={styles.cell(size, tint)}>
        {content}
      </View>
    )
  }
  return (
    <Pressable
      testID={id}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={() => onSelect(cell)}
      style={styles.cell(size, tint)}
    >
      {content}
    </Pressable>
  )
})
