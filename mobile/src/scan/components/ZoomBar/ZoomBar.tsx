import { useState } from 'react'
import { View } from 'react-native'
import { type SharedValue, useAnimatedReaction } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useIntl } from '@/i18n/hooks/useIntl'
import { activePresetIndex, type ZoomPreset } from '@/scan/utils/zoom.utils'
import { styles } from './ZoomBar.styles'
import { ZoomPresetButton } from './ZoomPresetButton'

/**
 * The zoom presets above the shutter, as in the iPhone Camera app. The highlighted preset shows the zoom of the preview,
 * also between two stops. The bar reads the zoom on the UI thread and renders only when its text or highlight changes.
 * It renders nothing without presets.
 */
export function ZoomBar({
  presets,
  zoom,
  target,
  multiplier,
  onSelect,
}: {
  presets: readonly ZoomPreset[]
  /** Raw factor of the camera controller, as the preview shows it. */
  zoom: SharedValue<number>
  /** Raw factor that the player asked for. It decides the highlight, so a tap moves the highlight at once. */
  target: SharedValue<number>
  multiplier: number
  onSelect: (raw: number) => void
}) {
  const intl = useIntl()
  // tenths: the display zoom times 10, the precision of the text.
  const [shown, setShown] = useState(() => ({
    active: activePresetIndex(presets, target.get()),
    tenths: Math.round(zoom.get() * multiplier * 10),
  }))
  useAnimatedReaction(
    () => ({ active: activePresetIndex(presets, target.value), tenths: Math.round(zoom.value * multiplier * 10) }),
    (next, previous) => {
      if (next.active !== previous?.active || next.tenths !== previous.tenths) scheduleOnRN(setShown, next)
    },
  )
  if (presets.length === 0) return null
  const number = (value: number) => intl.formatNumber(value, { maximumFractionDigits: 1 })
  return (
    <View testID="zoom-bar" style={styles.bar} pointerEvents="box-none">
      {presets.map((preset, index) => {
        const selected = index === shown.active
        const value = number(selected ? shown.tenths / 10 : preset.display)
        return (
          <ZoomPresetButton
            key={preset.raw}
            testID={`zoom-preset-${index}`}
            label={intl.formatMessage({ id: 'scan.camera.zoomPreset' }, { zoom: value })}
            text={selected ? intl.formatMessage({ id: 'scan.camera.zoomValue' }, { zoom: value }) : value}
            selected={selected}
            onPress={() => onSelect(preset.raw)}
          />
        )
      })}
    </View>
  )
}
