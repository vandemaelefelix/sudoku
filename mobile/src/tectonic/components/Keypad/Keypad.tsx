import { useMemo } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import type { TectonicLayout } from '@sudoku/core'
import { useEased } from '@/hooks/useEased'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'
import { completeDigits, keyRows } from '@/tectonic/utils/keypad.utils'
import { styles } from './Keypad.styles'

type KeyProps = {
  digit: number
  notesMode: boolean
  complete: boolean
  disabled: boolean
  onPress(digit: number): void
}

/** A complete key fades to the disabled opacity. It starts at that opacity when the game mounts with the digit complete. */
function Key({ digit, notesMode, complete, disabled, onPress }: KeyProps) {
  const intl = useIntl()
  const { theme } = useUnistyles()
  const reduceMotion = useReducedMotion()
  // With Reduce Motion the key changes at once.
  const target = complete ? theme.opacity.disabled : 1
  const fade = useEased(target)
  const fadeStyle = useAnimatedStyle(() => ({ opacity: reduceMotion ? target : fade.get() }))
  const name = intl.formatMessage({ id: notesMode ? 'game.key.note' : 'game.key.enter' }, { digit })
  const off = disabled || complete
  return (
    <Animated.View testID={`tectonic-key-${digit}-fade`} style={fadeStyle}>
      <Pressable
        testID={`tectonic-key-${digit}`}
        accessibilityRole="button"
        accessibilityLabel={complete ? intl.formatMessage({ id: 'game.key.placed' }, { name }) : name}
        accessibilityState={{ disabled: off }}
        disabled={off}
        onPress={() => onPress(digit)}
        style={styles.key}
      >
        <Text allowFontScaling={false} style={styles.digit}>
          {digit}
        </Text>
      </Pressable>
    </Animated.View>
  )
}

/**
 * The keys 1 to the largest region size (TF-11). A key above the size of the selected region is off. A key is also off
 * and faded when every region that can hold its digit has it (TF-16).
 */
export function Keypad({ layout }: { layout: TectonicLayout }) {
  const { board, paused, notesMode } = useGameState()
  const { digit: enter } = useGameActions()
  const rows = useMemo(() => keyRows(layout), [layout])
  const complete = useMemo(() => completeDigits(board), [board])
  const { selected, layout: shape } = board
  const regionSize = selected === null ? Infinity : shape.regions[shape.regionOf[selected]!]!.length
  const locked = board.status !== 'playing' || paused
  return (
    <View testID="tectonic-keypad" style={[styles.keypad, locked && styles.locked]}>
      {rows.map((digits) => (
        <View key={digits[0]} style={styles.row}>
          {digits.map((digit) => (
            <Key
              key={digit}
              digit={digit}
              notesMode={notesMode}
              complete={complete.includes(digit)}
              disabled={locked || digit > regionSize}
              onPress={enter}
            />
          ))}
        </View>
      ))}
    </View>
  )
}
