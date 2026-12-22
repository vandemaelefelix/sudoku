import { View } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { NumberKey } from '@/gameKit/components/NumberKey'
import { useEased } from '@/hooks/useEased'
import { styles } from './KeypadShell.styles'

export type KeypadShellProps<TDigit extends number = number> = {
  rows: readonly (readonly TDigit[])[]
  complete: readonly number[]
  locked: boolean
  notesMode: boolean
  isKeyDisabled?: (digit: TDigit) => boolean
  onPress(digit: TDigit): void
  testID?: string
  rowTestIDPrefix?: string
  keyTestIDPrefix?: string
  keyFadeTestID?: boolean
  completeLabelId?: 'game.key.complete' | 'game.key.placed'
}

export function KeypadShell<TDigit extends number = number>({
  rows,
  complete,
  locked,
  notesMode,
  isKeyDisabled,
  onPress,
  testID = 'keypad',
  rowTestIDPrefix = 'keypad-row',
  keyTestIDPrefix = 'number-key',
  keyFadeTestID = false,
  completeLabelId = 'game.key.complete',
}: KeypadShellProps<TDigit>) {
  const { theme } = useUnistyles()
  const opacity = useEased(locked ? theme.opacity.locked : 1)
  const lockStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }))
  return (
    <Animated.View testID={testID} style={[styles.keypad, lockStyle]}>
      {rows.map((digits, row) => (
        <View key={digits[0]} testID={`${rowTestIDPrefix}-${row}`} style={styles.row}>
          {digits.map((digit) => (
            <NumberKey
              key={digit}
              digit={digit}
              notesMode={notesMode}
              complete={complete.includes(digit)}
              disabled={locked || (isKeyDisabled?.(digit) ?? false)}
              onPress={onPress}
              testID={keyFadeTestID ? `${keyTestIDPrefix}-${digit}-fade` : `${keyTestIDPrefix}-${digit}`}
              pressableTestID={keyFadeTestID ? `${keyTestIDPrefix}-${digit}` : undefined}
              completeLabelId={completeLabelId}
            />
          ))}
        </View>
      ))}
    </Animated.View>
  )
}
