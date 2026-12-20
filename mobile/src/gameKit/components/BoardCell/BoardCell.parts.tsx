import type { ReactNode } from 'react'
import { Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import Animated, { FadeIn, FadeOut, useAnimatedStyle } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { NO_PULSE } from '@/constants/pulse.constants'
import { FillFade } from '@/gameKit/components/FillFade'
import { HINT_FADE_MS } from '@/gameKit/constants/hint.constants'
import { INTRO_RISE } from '@/gameKit/constants/intro.constants'
import type { Intro } from '@/gameKit/hooks/useGridIntro'
import type { Shade } from '@/gameKit/utils/cellView.utils'
import { introCellAlpha } from '@/gameKit/utils/intro.utils'
import type { Pulse } from '@/hooks/usePulse'
import { easeOut } from '@/utils/motion.utils'
import { popScale, waveOpacity } from '@/utils/pulse.utils'
import { styles } from './BoardCell.styles'

// A hint role fades in and out. A layout animation follows the system setting, so with Reduce Motion a role shows at once.
export const ROLE_IN = FadeIn.duration(HINT_FADE_MS).easing(easeOut)
export const ROLE_OUT = FadeOut.duration(HINT_FADE_MS).easing(easeOut)

const ROLE_FADE = { entering: ROLE_IN, exiting: ROLE_OUT }

// The animated styles live in their own components. A cell without a pulse or an intro (the correction grid, the settings
// preview) then makes no Reanimated style: 60 cells with three each took about 1 s to mount on a OnePlus 6T.
export function WaveLayer({ pulse, cell, testID }: { pulse: Pulse; cell: number; testID: string }) {
  const { delays, elapsed, look } = pulse
  const waveStyle = useAnimatedStyle(() => ({
    opacity: waveOpacity(elapsed.get(), delays.get()[cell] ?? NO_PULSE, look.get()),
  }))
  return <Animated.View testID={testID} style={[styles.wave, waveStyle]} />
}

type RiseProps = {
  intro: Intro | undefined
  diagonal: number
  style?: StyleProp<ViewStyle>
  pointerEvents?: 'none' | undefined
  children: ReactNode
}

export function RiseView({ intro, diagonal, style, pointerEvents, children }: RiseProps) {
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

function IntroView({ intro, diagonal, style, pointerEvents, children }: RiseProps & { intro: Intro }) {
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

type PopProps = {
  pulse: Pulse | undefined
  cell: number
  style: StyleProp<TextStyle>
  /** The digit is a hint support: it fades in and out. */
  accent: boolean
  children: ReactNode
}

export function PopText({ pulse, cell, style, accent, children }: PopProps) {
  if (pulse)
    return (
      <PulsedText pulse={pulse} cell={cell} style={style} accent={accent}>
        {children}
      </PulsedText>
    )
  // The key makes a new text when the role starts or ends, so the fade plays.
  if (accent)
    return (
      <Animated.Text key="support" allowFontScaling={false} {...ROLE_FADE} style={style}>
        {children}
      </Animated.Text>
    )
  return (
    <Text key="digit" allowFontScaling={false} style={style}>
      {children}
    </Text>
  )
}

function PulsedText({ pulse, cell, style, accent, children }: PopProps & { pulse: Pulse }) {
  const { delays, elapsed, look } = pulse
  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: popScale(elapsed.get(), delays.get()[cell] ?? NO_PULSE, look.get()) }],
  }))
  return (
    <Animated.Text
      key={accent ? 'support' : 'digit'}
      allowFontScaling={false}
      {...(accent ? ROLE_FADE : {})}
      style={[style, popStyle]}
    >
      {children}
    </Animated.Text>
  )
}

type NotesProps = {
  notes: string
  struck: string
  selected: boolean
  noteStyle: StyleProp<TextStyle>
  noteID: string
  intro: Intro | undefined
  diagonal: number
  places: readonly string[]
}

export function CellNotes({ notes, struck, selected, noteStyle, noteID, intro, diagonal, places }: NotesProps) {
  return (
    <RiseView intro={intro} diagonal={diagonal} style={styles.notes} pointerEvents="none">
      {places.map((place) => (
        <View key={place} testID={`${noteID}-slot-${place}`} style={styles.noteSlot}>
          {notes.includes(place) && (
            <Text
              testID={`${noteID}-${place}`}
              allowFontScaling={false}
              style={[styles.note, noteStyle, selected && styles.noteSelected]}
            >
              {place}
            </Text>
          )}
          {struck.includes(place) && (
            <Animated.View testID={`${noteID}-strike-${place}`} {...ROLE_FADE} style={styles.noteStrike} />
          )}
        </View>
      ))}
    </RiseView>
  )
}

/**
 * A fill layer of a display cell: the shade or the conflict fill. It cross-fades on a change. The colours come from the theme
 * hook, not from the cell styles: after Settings opens a second time, Unistyles no longer updates the fill styles of a preview
 * on a theme switch (ADR-031). Only a display grid renders this, so the cells of a game still read no theme hook (ADR-015).
 */
export function DisplayFill({
  fillKey,
  opacity,
  testID,
}: {
  fillKey: Shade | 'conflict'
  opacity: number
  testID: string
}) {
  const { theme } = useUnistyles()
  const colours = theme.components.cell
  const styleFor = (key: string) =>
    key === 'peer'
      ? { backgroundColor: colours.peer, opacity }
      : key === 'same'
        ? { backgroundColor: colours.same, opacity }
        : key === 'conflict'
          ? { backgroundColor: colours.conflictFill }
          : undefined
  return <FillFade fillKey={fillKey} styleFor={styleFor} testID={testID} />
}
