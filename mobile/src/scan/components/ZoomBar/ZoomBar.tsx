import { Pressable, Text, View } from 'react-native'
import { useIntl } from '@/i18n/hooks/useIntl'
import { activePresetIndex, type ZoomPreset } from '@/scan/utils/zoom.utils'
import { pressedStyles } from '@/theme/pressed.styles'
import { styles } from './ZoomBar.styles'

/**
 * The zoom presets above the shutter, as in the iPhone Camera app. The highlighted preset shows the zoom of this moment,
 * also between two stops. It renders nothing without presets.
 */
export function ZoomBar({
  presets,
  zoom,
  multiplier,
  onSelect,
}: {
  presets: readonly ZoomPreset[]
  /** Raw factor of the camera controller. */
  zoom: number
  multiplier: number
  onSelect: (raw: number) => void
}) {
  const intl = useIntl()
  if (presets.length === 0) return null
  const active = activePresetIndex(presets, zoom)
  const number = (value: number) => intl.formatNumber(value, { maximumFractionDigits: 1 })
  return (
    <View testID="zoom-bar" style={styles.bar} pointerEvents="box-none">
      {presets.map((preset, index) => {
        const selected = index === active
        const value = number(selected ? zoom * multiplier : preset.display)
        return (
          <Pressable
            key={preset.raw}
            testID={`zoom-preset-${index}`}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={intl.formatMessage({ id: 'scan.camera.zoomPreset' }, { zoom: value })}
            style={({ pressed }) => [styles.preset, selected && styles.selected, pressed && pressedStyles.pressed]}
            onPress={() => onSelect(preset.raw)}
          >
            <Text style={[styles.value, selected && styles.selectedValue]}>
              {selected ? intl.formatMessage({ id: 'scan.camera.zoomValue' }, { zoom: value }) : value}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
