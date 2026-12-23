import { Pressable, Text, View } from 'react-native'
import { LEVELS, type Level } from '@sudoku/core'
import { LEVEL_LABELS } from '@/constants/level.constants'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { pressedStyles } from '@/theme/pressed.styles'
import { DIFFICULTY_BAR_HEIGHTS } from './CustomSheet.constants'
import { styles } from './CustomSheet.styles'

type DifficultyBarsProps = {
  value: Level
  onChange(level: Level): void
}

/** Four rising bars for Easy, Medium, Hard and Expert. A tap selects the level. */
export function DifficultyBars({ value, onChange }: DifficultyBarsProps) {
  const intl = useIntl()
  const haptics = useHaptics()
  return (
    <View>
      <Text accessibilityRole="header" style={styles.sectionLabel}>
        {intl.formatMessage({ id: 'tectonic.custom.difficultyTitle' })}
      </Text>
      <View style={styles.difficultyRow}>
        {LEVELS.map((level) => {
          const selected = value === level
          const label = intl.formatMessage({ id: LEVEL_LABELS[level] })
          return (
            <Pressable
              key={level}
              testID={`tectonic-custom-level-${level}`}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              onPress={() => {
                if (level !== value) haptics.play('tick')
                onChange(level)
              }}
              style={({ pressed }) => [
                styles.difficultyOption,
                selected && styles.difficultyOptionSelected,
                pressed && pressedStyles.pressed,
              ]}
            >
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.bar,
                    { height: `${DIFFICULTY_BAR_HEIGHTS[level] * 100}%` },
                    selected && styles.barSelected,
                  ]}
                />
              </View>
              <Text style={[styles.difficultyLabel, selected && styles.difficultyLabelSelected]}>{label}</Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
