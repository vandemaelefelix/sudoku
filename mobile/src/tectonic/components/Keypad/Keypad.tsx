import { useMemo } from 'react'
import { Pressable, Text, View } from 'react-native'
import type { TectonicLayout } from '@sudoku/core'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'
import { keyRows } from '@/tectonic/utils/keypad.utils'
import { styles } from './Keypad.styles'

/** The keys 1 to the largest region size (TF-11). A key above the size of the selected region is off. */
export function Keypad({ layout }: { layout: TectonicLayout }) {
  const intl = useIntl()
  const { board, paused, notesMode } = useGameState()
  const { digit: enter } = useGameActions()
  const rows = useMemo(() => keyRows(layout), [layout])
  const { selected, layout: shape } = board
  const regionSize = selected === null ? Infinity : shape.regions[shape.regionOf[selected]!]!.length
  const locked = board.status !== 'playing' || paused
  return (
    <View testID="tectonic-keypad" style={[styles.keypad, locked && styles.locked]}>
      {rows.map((digits) => (
        <View key={digits[0]} style={styles.row}>
          {digits.map((digit) => (
            <Pressable
              key={digit}
              testID={`tectonic-key-${digit}`}
              accessibilityRole="button"
              accessibilityLabel={intl.formatMessage({ id: notesMode ? 'game.key.note' : 'game.key.enter' }, { digit })}
              accessibilityState={{ disabled: locked || digit > regionSize }}
              disabled={locked || digit > regionSize}
              onPress={() => enter(digit)}
              style={styles.key}
            >
              <Text allowFontScaling={false} style={styles.digit}>
                {digit}
              </Text>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  )
}
