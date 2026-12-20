import { type ReactNode, useEffect, useRef } from 'react'
import { Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { NO_PULSE } from '@/constants/pulse.constants'
import { FillFade } from '@/gameKit/components/FillFade'
import { HINT_FADE_MS } from '@/gameKit/constants/hint.constants'
import { INTRO_RISE } from '@/gameKit/constants/intro.constants'
import type { Intro } from '@/gameKit/hooks/useGridIntro'
import type { CellReveal, Shade } from '@/gameKit/utils/cellView.utils'
import { introCellAlpha } from '@/gameKit/utils/intro.utils'
import type { Pulse } from '@/hooks/usePulse'
import { easeOut } from '@/utils/motion.utils'
import { popScale, waveOpacity } from '@/utils/pulse.utils'
import { PICK_FADE_MS } from './BoardCell.constants'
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

type RingProps = {
  testID: string
  open: boolean
  inset: number
  radius: number | undefined
  reveal: CellReveal | undefined
}

// Without a reveal the ring makes no animated style.
export function RingLayer({ reveal, ...ring }: RingProps) {
  if (!reveal) return <RingView {...ring} />
  return <RevealedRing reveal={reveal} {...ring} />
}

function RingView({ testID, open, inset, radius }: Omit<RingProps, 'reveal'>) {
  return <View testID={testID} pointerEvents="none" style={[styles.ring(inset, radius), open && styles.ringOpen]} />
}

function RevealedRing({ reveal, testID, open, inset, radius }: RingProps & { reveal: CellReveal }) {
  const fade = useAnimatedStyle(() => ({ opacity: reveal.ringAt() }))
  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      style={[styles.ring(inset, radius), open && styles.ringOpen, fade]}
    />
  )
}

type ScanDigitProps = {
  digit: number
  cell: number
  row: number
  col: number
  style: StyleProp<TextStyle>
  reveal: CellReveal | undefined
  pulse: Pulse | undefined
  testID: string | undefined
}

/**
 * The digit of a cell on the correction screen. It follows the clock of the scan transition. A digit that the player picks fades in
 * and rises like the sweep. The first render and the transition do not play it. The text stays when the digit is gone: it is empty.
 */
export function ScanDigit({ digit, cell, row, col, style, reveal, pulse, testID }: ScanDigitProps) {
  const reduced = useReducedMotion()
  const pick = useSharedValue(1)
  const shown = useRef(digit)
  const transition = reveal !== undefined
  useEffect(() => {
    if (digit === shown.current) return
    shown.current = digit
    if (transition) return
    pick.set(0)
    pick.set(withTiming(1, { duration: PICK_FADE_MS, easing: easeOut, reduceMotion: ReduceMotion.Never }))
  }, [digit, transition, pick])
  const { delays, elapsed, look } = pulse ?? {}
  const animated = useAnimatedStyle(() => {
    const alpha = reveal ? reveal.digitAt(row, col) : 1
    const picked = pick.get()
    const sweep = reveal?.still ? 0 : (1 - alpha) * INTRO_RISE
    const rise = sweep + (reduced ? 0 : (1 - picked) * INTRO_RISE)
    const pop = look ? popScale(elapsed?.get() ?? 0, delays?.get()[cell] ?? NO_PULSE, look.get()) : 1
    return {
      opacity: alpha * picked,
      transform: look ? [{ translateY: rise }, { scale: pop }] : [{ translateY: rise }],
    }
  })
  return (
    <Animated.Text testID={testID} style={[style, animated]}>
      {digit === 0 ? '' : digit}
    </Animated.Text>
  )
}
