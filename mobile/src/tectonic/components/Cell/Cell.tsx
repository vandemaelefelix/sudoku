import { memo, useCallback } from 'react'
import { Pressable, Text, View } from 'react-native'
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
  right,
  bottom,
  label,
  pulse,
  intro,
  tile,
  interactive = true,
  markKind,
  markId,
  onSelect,
}: CellProps) {
  const { delays, elapsed, look } = pulse ?? {}
  const waveStyle = useAnimatedStyle(() => ({
    opacity: look ? waveOpacity(elapsed?.get() ?? 0, delays?.get()[cell] ?? NO_PULSE, look.get()) : 0,
  }))
  const diagonal = Math.floor(cell / cols) + (cell % cols)
  const introStyle = useAnimatedStyle(() => {
    const alpha = intro ? introCellAlpha(intro.elapsed.get(), diagonal, intro.look) : 1
    const rise = intro?.look.reduced ? 0 : (1 - alpha) * INTRO_RISE
    return { opacity: alpha, transform: [{ translateY: rise }] }
  })
  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: look ? popScale(elapsed?.get() ?? 0, delays?.get()[cell] ?? NO_PULSE, look.get()) : 1 }],
  }))
  const shadeStyleFor = useCallback(
    (key: string) =>
      key === 'peer' ? [styles.peer, SHADE_OPACITY] : key === 'same' ? [styles.same, SHADE_OPACITY] : undefined,
    [],
  )
  const digitView = digit !== 0 && (
    <Animated.View style={introStyle}>
      <Animated.Text
        allowFontScaling={false}
        style={[styles[digitStyle], cellDigitMetrics(fittedDigitSize(size, styles[digitStyle].fontSize)), popStyle]}
      >
        {digit}
      </Animated.Text>
    </Animated.View>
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
      {pulse && <Animated.View testID={`tectonic-cell-${cell}-wave`} style={[styles.wave, waveStyle]} />}
      {(markKind === 'hint' || markKind === 'undo') && (
        <CellFlash key={markId} kind={markKind} testIDPrefix={`tectonic-cell-${cell}-flash`} />
      )}
      {markKind === 'mistake' && digitView ? <MistakeShake key={markId}>{digitView}</MistakeShake> : digitView}
      {digit === 0 && notes !== '' && (
        <Animated.View style={[styles.notes, introStyle]} pointerEvents="none">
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
        </Animated.View>
      )}
    </>
  )
  if (!interactive) {
    return (
      <View testID={`tectonic-cell-${cell}`} style={styles.cell(size, tint, right, bottom)}>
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
      style={styles.cell(size, tint, right, bottom)}
    >
      {content}
    </Pressable>
  )
})
