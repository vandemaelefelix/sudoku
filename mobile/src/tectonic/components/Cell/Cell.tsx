import { memo, useCallback, type ReactNode } from 'react'
import { Pressable, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import Animated, { FadeIn, FadeOut, useAnimatedStyle } from 'react-native-reanimated'
import { NO_PULSE } from '@/constants/pulse.constants'
import { CellFlash, MistakeShake } from '@/gameKit/components/CellEffects'
import { ConflictHatch } from '@/gameKit/components/ConflictHatch'
import { FillFade } from '@/gameKit/components/FillFade'
import { TileLayer } from '@/gameKit/components/TileLayer'
import { HINT_FADE_MS } from '@/gameKit/constants/hint.constants'
import { INTRO_RISE } from '@/gameKit/constants/intro.constants'
import type { Intro } from '@/gameKit/hooks/useGridIntro'
import type { SelectionTile } from '@/gameKit/hooks/useSelectionTile'
import { introCellAlpha } from '@/gameKit/utils/intro.utils'
import type { MarkKind } from '@/gameKit/utils/mark.utils'
import type { Pulse } from '@/hooks/usePulse'
import { ASSIST_SHADE_OPACITY } from '@/tectonic/constants/assists.constants'
import type { CellView } from '@/tectonic/utils/cell.utils'
import { cellDigitMetrics, cellNoteMetrics, fittedDigitSize, fittedNoteSize } from '@/theme/typography'
import { easeOut } from '@/utils/motion.utils'
import { popScale, waveOpacity } from '@/utils/pulse.utils'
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
  cols?: number
  /** The side of the cell in points. */
  size: number
  label: string
  pulse?: Pulse
  intro?: Intro
  tile?: SelectionTile
  interactive?: boolean
  markKind?: MarkKind | undefined
  markId?: number | undefined
  onSelect(cell: number): void
}

// The three animated styles live in their own components. A cell without a pulse or an intro (the correction grid, the settings
// preview) then makes no Reanimated style: 60 cells with three each took about 1 s to mount on a OnePlus 6T.
function WaveLayer({ pulse, cell }: { pulse: Pulse; cell: number }) {
  const { delays, elapsed, look } = pulse
  const waveStyle = useAnimatedStyle(() => ({
    opacity: waveOpacity(elapsed.get(), delays.get()[cell] ?? NO_PULSE, look.get()),
  }))
  return <Animated.View testID={`tectonic-cell-${cell}-wave`} style={[styles.wave, waveStyle]} />
}

function RiseView({
  intro,
  diagonal,
  style,
  pointerEvents,
  children,
}: {
  intro: Intro | undefined
  diagonal: number
  style?: StyleProp<ViewStyle>
  pointerEvents?: 'none' | undefined
  children: ReactNode
}) {
  if (!intro)
    return (
      <View style={style} pointerEvents={pointerEvents}>
        {children}
      </View>
    )
  return (
    <IntroView intro={intro} diagonal={diagonal} style={style} pointerEvents={pointerEvents}>
      {children}
    </IntroView>
  )
}

function IntroView({
  intro,
  diagonal,
  style,
  pointerEvents,
  children,
}: {
  intro: Intro
  diagonal: number
  style?: StyleProp<ViewStyle>
  pointerEvents?: 'none' | undefined
  children: ReactNode
}) {
  const introStyle = useAnimatedStyle(() => {
    const alpha = introCellAlpha(intro.elapsed.get(), diagonal, intro.look)
    const rise = intro.look.reduced ? 0 : (1 - alpha) * INTRO_RISE
    return { opacity: alpha, transform: [{ translateY: rise }] }
  })
  return (
    <Animated.View style={[style, introStyle]} pointerEvents={pointerEvents}>
      {children}
    </Animated.View>
  )
}

function PopText({
  pulse,
  cell,
  style,
  children,
}: {
  pulse: Pulse | undefined
  cell: number
  style: StyleProp<TextStyle>
  children: ReactNode
}) {
  if (!pulse)
    return (
      <Text allowFontScaling={false} style={style}>
        {children}
      </Text>
    )
  return (
    <PulsedText pulse={pulse} cell={cell} style={style}>
      {children}
    </PulsedText>
  )
}

function PulsedText({
  pulse,
  cell,
  style,
  children,
}: {
  pulse: Pulse
  cell: number
  style: StyleProp<TextStyle>
  children: ReactNode
}) {
  const { delays, elapsed, look } = pulse
  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: popScale(elapsed.get(), delays.get()[cell] ?? NO_PULSE, look.get()) }],
  }))
  return (
    <Animated.Text allowFontScaling={false} style={[style, popStyle]}>
      {children}
    </Animated.Text>
  )
}

/** One cell. The props are primitives, plus onSelect, pulse and intro, which keep their identity: memo skips unchanged cells. */
export const Cell = memo(function Cell({
  cell,
  cols = 1,
  size,
  digit,
  digitStyle,
  notes,
  fill,
  selected,
  shade,
  hintFill,
  tint,
  label,
  pulse,
  intro,
  tile,
  interactive = true,
  markKind,
  markId,
  onSelect,
}: CellProps) {
  const diagonal = Math.floor(cell / cols) + (cell % cols)
  const shadeStyleFor = useCallback(
    (key: string) =>
      key === 'peer' ? [styles.peer, SHADE_OPACITY] : key === 'same' ? [styles.same, SHADE_OPACITY] : undefined,
    [],
  )
  const digitView = digit !== 0 && (
    <RiseView intro={intro} diagonal={diagonal}>
      <PopText
        pulse={pulse}
        cell={cell}
        style={[styles[digitStyle], cellDigitMetrics(fittedDigitSize(size, styles[digitStyle].fontSize))]}
      >
        {digit}
      </PopText>
    </RiseView>
  )
  const content = (
    <>
      {!interactive ? (
        <FillFade fillKey={shade} styleFor={shadeStyleFor} testID={`tectonic-cell-${cell}-shade`} />
      ) : (
        shade !== 'none' && (
          <View testID={`tectonic-cell-${cell}-shade`} style={[styles.overlay, styles[shade], SHADE_OPACITY]} />
        )
      )}
      {tile ? (
        <TileLayer cell={cell} cols={cols} tile={tile} testID={`tectonic-cell-${cell}-tile`} />
      ) : (
        selected && <View testID={`tectonic-cell-${cell}-tile`} style={[styles.overlay, styles.selected]} />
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
      {pulse && <WaveLayer pulse={pulse} cell={cell} />}
      {(markKind === 'hint' || markKind === 'undo') && (
        <CellFlash key={markId} kind={markKind} testIDPrefix={`tectonic-cell-${cell}-flash`} />
      )}
      {markKind === 'mistake' && digitView ? <MistakeShake key={markId}>{digitView}</MistakeShake> : digitView}
      {digit === 0 && notes !== '' && (
        <RiseView intro={intro} diagonal={diagonal} style={styles.notes} pointerEvents="none">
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
        </RiseView>
      )}
    </>
  )
  if (!interactive) {
    return (
      <View testID={`tectonic-cell-${cell}`} style={styles.cell(size, tint)}>
        {content}
      </View>
    )
  }
  return (
    <Pressable
      testID={`tectonic-cell-${cell}`}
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
