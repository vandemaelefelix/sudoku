import { useMemo } from 'react'
import { View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useSharedValue, type SharedValue } from 'react-native-reanimated'
import { CUSTOM_SIDE_MAX, CUSTOM_SIDE_MIN } from '@/home/constants/customTectonic.constants'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { GRID_BOX_SIZE, HANDLE_DOT_SIZE, HANDLE_TOUCH_SIZE } from './CustomSheet.constants'
import { styles } from './CustomSheet.styles'

type SizeGridDragProps = {
  rows: number
  cols: number
  onChange(size: { rows: number; cols: number }): void
}

type DragState = { startRows: number; startCols: number; lastRows: number; lastCols: number }

function clampSide(value: number): number {
  return Math.max(CUSTOM_SIDE_MIN, Math.min(CUSTOM_SIDE_MAX, Math.round(value)))
}

function makeResizeGesture(
  drag: SharedValue<DragState>,
  rows: number,
  cols: number,
  step: number,
  onStep: (size: { rows: number; cols: number }) => void,
) {
  return (
    Gesture.Pan()
      .runOnJS(true)
      // The drag starts on touch, so that the ScrollView of the sheet cannot take a vertical drag first.
      .minDistance(0)
      .onStart(() => {
        drag.set({ startRows: rows, startCols: cols, lastRows: rows, lastCols: cols })
      })
      .onUpdate((event) => {
        const state = drag.get()
        const nextCols = clampSide(state.startCols + event.translationX / step)
        const nextRows = clampSide(state.startRows + event.translationY / step)
        if (nextRows === state.lastRows && nextCols === state.lastCols) return
        drag.set({ ...state, lastRows: nextRows, lastCols: nextCols })
        onStep({ rows: nextRows, cols: nextCols })
      })
  )
}

/** Fixed-size box showing the chosen rows x cols grid. Dragging the bottom-right corner resizes it cell by cell. */
export function SizeGridDrag({ rows, cols, onChange }: SizeGridDragProps) {
  const haptics = useHaptics()
  const step = GRID_BOX_SIZE / CUSTOM_SIDE_MAX
  const width = cols * step
  const height = rows * step
  const drag = useSharedValue<DragState>({ startRows: rows, startCols: cols, lastRows: rows, lastCols: cols })

  const gesture = useMemo(
    () =>
      makeResizeGesture(drag, rows, cols, step, (next) => {
        haptics.play('tap')
        onChange(next)
      }),
    [drag, rows, cols, step, haptics, onChange],
  )

  return (
    <View
      testID="tectonic-custom-grid-box"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.gridBox, { width: GRID_BOX_SIZE, height: GRID_BOX_SIZE }]}
    >
      <View testID="tectonic-custom-grid" style={[styles.activeGrid, { width, height }]}>
        {Array.from({ length: rows - 1 }, (_, index) => (
          <View key={`r-${index}`} style={[styles.gridLineH, { top: (index + 1) * step }]} />
        ))}
        {Array.from({ length: cols - 1 }, (_, index) => (
          <View key={`c-${index}`} style={[styles.gridLineV, { left: (index + 1) * step }]} />
        ))}
      </View>
      <GestureDetector gesture={gesture}>
        <View
          testID="tectonic-custom-handle"
          style={[
            styles.handleHit,
            {
              width: HANDLE_TOUCH_SIZE,
              height: HANDLE_TOUCH_SIZE,
              left: width - HANDLE_TOUCH_SIZE / 2,
              top: height - HANDLE_TOUCH_SIZE / 2,
            },
          ]}
        >
          <View
            style={[
              styles.handleDot,
              { width: HANDLE_DOT_SIZE, height: HANDLE_DOT_SIZE, borderRadius: HANDLE_DOT_SIZE / 2 },
            ]}
          />
        </View>
      </GestureDetector>
    </View>
  )
}
