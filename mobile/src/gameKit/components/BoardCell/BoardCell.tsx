import { memo, useMemo } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { CellFlash, MistakeShake } from '@/gameKit/components/CellEffects'
import { ConflictHatch } from '@/gameKit/components/ConflictHatch'
import { TileLayer } from '@/gameKit/components/TileLayer'
import type { Intro } from '@/gameKit/hooks/useGridIntro'
import type { SelectionTile } from '@/gameKit/hooks/useSelectionTile'
import { cellTestIDs, type CellReveal, type CellView, type PartIDs } from '@/gameKit/utils/cellView.utils'
import type { MarkKind } from '@/gameKit/utils/mark.utils'
import type { Pulse } from '@/hooks/usePulse'
import { SHARED_TYPE } from '@/theme/shared.tokens'
import { SelectionFill } from '@/gameKit/components/TapMark'
import { cellDigitMetrics, cellNoteMetrics, fittedDigitSize, fittedNoteSize } from '@/theme/typography'
import {
  BADGE_INSET,
  DIGIT_SCALE_SHARE,
  NOTE_PLACES,
  SOLUTION_FADE_MS,
  SOLUTION_HIDE_MS,
  SOLUTION_STAGGER_MS,
} from './BoardCell.constants'
import {
  CellNotes,
  DisplayFill,
  PopText,
  RingLayer,
  RiseView,
  ROLE_IN,
  ROLE_OUT,
  ScanDigit,
  WaveLayer,
} from './BoardCell.parts'
import { styles } from './BoardCell.styles'

const DEFAULT_RING = { inset: 3 }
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
  digitFit?: 'fit' | 'scale'
  digitFade?: boolean
  /** The board draws the tile of the open cell: the cell draws none. */
  outerTile?: boolean
  /** See BoardLook. */
  strongTarget?: boolean
  /** The cell shows, but takes no tap and no VoiceOver stop. */
  disabled?: boolean
  /** The check ring: see BoardLook. */
  ring?: { inset: number; radius?: number } | undefined
  /** The scan transition. Without it, everything shows. */
  reveal?: CellReveal | undefined
  /** Other prefixes for parts of the cell, to keep the IDs of a screen. */
  ids?: PartIDs | undefined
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
  check = 'none',
  badDigit = false,
  warnFill = false,
  solutionDigit = 0,
  cornerNote = '',
  badgeTag = '',
  badgeValue = '',
  badgeLow = false,
  label,
  shadeOpacity,
  digitSize = 'full',
  digitFit = 'fit',
  digitFade = false,
  outerTile = false,
  strongTarget = false,
  disabled = false,
  ring = DEFAULT_RING,
  reveal,
  ids,
  interactive = true,
  testIDPrefix,
  pulse,
  intro,
  tile,
  markKind,
  markId,
  onSelect,
}: BoardCellProps) {
  const id = ids?.press ? `${ids.press}-${cell}` : `${testIDPrefix}-${cell}`
  const part = (key: keyof PartIDs, fallback: string) => (ids?.[key] ? `${ids[key]}-${cell}` : fallback)
  const { note: noteID, hatch: hatchID, ring: ringID } = cellTestIDs(testIDPrefix)
  const diagonal = Math.floor(cell / cols) + (cell % cols)
  const small = digitSize === 'small'
  // The tint shows through the shade.
  const shadeOpacityStyle = useMemo(() => ({ opacity: shadeOpacity }), [shadeOpacity])
  const digitKey = small ? (`${digitStyle}Small` as const) : digitStyle
  const scaledSize = (role: 'given' | 'entry') =>
    size * DIGIT_SCALE_SHARE * (styles[role].fontSize / SHARED_TYPE.given.scale)
  // The solution digit has the size that a given digit has under the same fit rule, so a shown solution never looks bigger than the digits.
  const solutionSize = digitFit === 'scale' ? scaledSize('given') : fittedDigitSize(size, styles.given.fontSize)
  const digitMetrics =
    digitFit === 'scale'
      ? styles.scaledDigit(size, scaledSize(digitStyle === 'given' ? 'given' : 'entry'))
      : small
        ? undefined
        : cellDigitMetrics(fittedDigitSize(size, styles[digitKey].fontSize))
  const scanDigit = digitFade && (
    <ScanDigit
      digit={digit}
      cell={cell}
      row={Math.floor(cell / cols)}
      col={cell % cols}
      style={[styles[digitKey], digitMetrics, badDigit && styles.badDigit]}
      reveal={reveal}
      pulse={pulse}
      testID={ids?.digit ? `${ids.digit}-${cell}` : undefined}
    />
  )
  const digitView = !digitFade && digit !== 0 && (
    <RiseView intro={intro} diagonal={diagonal}>
      <PopText
        pulse={pulse}
        cell={cell}
        accent={accentDigit}
        style={[styles[digitKey], digitMetrics, accentDigit && styles.accent, badDigit && styles.badDigit]}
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
      ) : warnFill ? (
        <View testID={part('fill', `${id}-warn`)} style={[styles.overlay, styles.warn]} />
      ) : (
        fill === 'conflict' && (
          <View testID={part('fill', `${id}-conflict`)} style={[styles.overlay, styles.conflict]} />
        )
      )}
      {!interactive ? (
        <DisplayFill fillKey={shade} opacity={shadeOpacity} testID={`${id}-shade`} />
      ) : (
        shade !== 'none' && <View testID={`${id}-shade`} style={[styles.overlay, styles[shade], shadeOpacityStyle]} />
      )}
      {outerTile ? null : tile ? (
        <TileLayer cell={cell} cols={cols} tile={tile} testID={`${id}-tile`} />
      ) : (
        selected && <SelectionFill cell={cell} testID={`${id}-tile`} style={[styles.overlay, styles.selected]} />
      )}
      {hintFill !== 'none' && (
        <Animated.View
          key={hintFill}
          testID={`${id}-hint-${hintFill}`}
          entering={ROLE_IN}
          exiting={ROLE_OUT}
          style={[
            styles.overlay,
            strongTarget && hintFill === 'target' ? styles.selected : styles[HINT_FILL_STYLE[hintFill]],
          ]}
        >
          {strongTarget && hintFill === 'target' && <View testID={`${id}-hint-ring`} style={styles.spot(size)} />}
        </Animated.View>
      )}
      {fill === 'conflict' && <ConflictHatch testID={hatchID} />}
      {pulse && <WaveLayer pulse={pulse} cell={cell} testID={part('wave', `${id}-wave`)} />}
      {(markKind === 'hint' || markKind === 'undo') && (
        <CellFlash key={markId} kind={markKind} testIDPrefix={`${id}-flash`} />
      )}
      {markKind === 'mistake' && digitView ? (
        <MistakeShake key={markId}>{digitView}</MistakeShake>
      ) : (
        scanDigit || digitView
      )}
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
      {digit === 0 && solutionDigit !== 0 && (
        <Animated.Text
          testID={part('solution', `${id}-solution`)}
          entering={FadeIn.duration(SOLUTION_FADE_MS).delay(diagonal * SOLUTION_STAGGER_MS)}
          exiting={FadeOut.duration(SOLUTION_HIDE_MS)}
          style={[styles.solution, styles.scaledDigit(size, solutionSize)]}
        >
          {solutionDigit}
        </Animated.Text>
      )}
      {cornerNote !== '' && (
        <Text testID={part('hint', `${id}-hint`)} style={styles.corner}>
          {cornerNote}
        </Text>
      )}
      {badgeTag !== '' && (
        <>
          <Text style={[styles.badge, { left: BADGE_INSET, top: BADGE_INSET }]}>{badgeTag}</Text>
          <Text
            testID={part('confidence', `${id}-badge`)}
            style={[styles.badge, badgeLow && styles.badgeLow, { right: BADGE_INSET, bottom: BADGE_INSET }]}
          >
            {badgeValue}
          </Text>
        </>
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
      {check !== 'none' && (
        <RingLayer
          testID={part('ring', `${ringID}-${cell}`)}
          open={check === 'open'}
          inset={ring.inset}
          radius={ring.radius}
          reveal={reveal}
        />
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
      accessible={!disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={() => onSelect(cell)}
      style={styles.cell(size, tint)}
    >
      {content}
    </Pressable>
  )
})
