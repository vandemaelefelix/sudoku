import { Pressable, Text, View } from 'react-native'
import { CUSTOM_REGION_MIN } from '@/home/constants/customTectonic.constants'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { pressedStyles } from '@/theme/pressed.styles'
import { REGION_SHAPE_ROWS } from './CustomSheet.constants'
import { styles } from './CustomSheet.styles'

type RegionSizePickerProps = {
  value: number
  onChange(value: number): void
}

/** A connected 9-cell shape. Cells 1 to 4 are always filled. Tapping cell n selects max region size max(4, n). */
export function RegionSizePicker({ value, onChange }: RegionSizePickerProps) {
  const intl = useIntl()
  const haptics = useHaptics()
  const choose = (cell: number) => {
    const next = Math.max(CUSTOM_REGION_MIN, cell)
    if (next === value) return
    haptics.play('tick')
    onChange(next)
  }
  return (
    <View>
      <Text accessibilityRole="header" style={styles.sectionLabel}>
        {intl.formatMessage({ id: 'tectonic.custom.regionTitle' })}
      </Text>
      <View style={styles.regionRow}>
        <View style={styles.regionGrid}>
          {REGION_SHAPE_ROWS.map((row) => (
            <View key={row[0]} style={styles.regionGridRow}>
              {row.map((cell) => {
                const filled = cell <= value
                const selectable = cell >= CUSTOM_REGION_MIN
                const label = selectable
                  ? intl.formatMessage({ id: 'tectonic.custom.regionOption' }, { count: cell })
                  : undefined
                return (
                  <Pressable
                    key={cell}
                    testID={`tectonic-custom-region-${cell}`}
                    accessibilityRole={selectable ? 'button' : 'none'}
                    accessibilityLabel={label}
                    accessibilityState={selectable ? { selected: value === cell } : undefined}
                    importantForAccessibility={selectable ? 'yes' : 'no'}
                    onPress={() => choose(cell)}
                    style={({ pressed }) => [
                      styles.regionCell,
                      filled && styles.regionCellFilled,
                      pressed && pressedStyles.pressed,
                    ]}
                  >
                    <Text style={[styles.regionCellText, filled && styles.regionCellTextFilled]}>{cell}</Text>
                  </Pressable>
                )
              })}
            </View>
          ))}
        </View>
        <Text testID="tectonic-custom-region-label" style={styles.regionCaption}>
          {intl.formatMessage({ id: 'tectonic.custom.regionUpTo' }, { count: value })}
        </Text>
      </View>
    </View>
  )
}
