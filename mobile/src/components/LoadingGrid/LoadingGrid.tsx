import { Canvas, Picture, Skia, TileMode, createPicture, type SkCanvas } from '@shopify/react-native-skia'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Modal, Text, View, type LayoutChangeEvent } from 'react-native'
import {
  cancelAnimation,
  Easing,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import type { Level } from '@sudoku/core'
import { LEVEL_LABELS } from '@/constants/level.constants'
import { SHIMMER_PEAK, SHIMMER_PERIOD, SHIMMER_WIDTH } from '@/constants/shimmer.constants'
import { useIntl } from '@/i18n/hooks/useIntl'
import type { Theme } from '@/theme/theme.types'
import { cellSizeIn } from '@/utils/tectonicBoardSize.utils'
import { styles } from './LoadingGrid.styles'

type LoadingGridProps = {
  /** The chosen grid size and level. Null keeps the overlay hidden. */
  target: { rows: number; cols: number; level: Level } | null
}

function makePaints(theme: Theme) {
  const fill = Skia.Paint()
  fill.setColor(Skia.Color(theme.components.cell.fill))
  const line = Skia.Paint()
  line.setColor(Skia.Color(theme.components.grid.cellLine))
  line.setStrokeWidth(theme.shape.gridLine.cell)
  const frame = Skia.Paint()
  frame.setColor(Skia.Color(theme.components.grid.frame))
  frame.setStrokeWidth(theme.shape.gridLine.outer)
  const shimmer = Skia.Paint()
  const accent = Skia.Color(theme.colors.accent)
  return { fill, line, frame, shimmer, accent: [accent[0]!, accent[1]!, accent[2]!] }
}

function ShimmerGridCanvas({ rows, cols, cellSize }: { rows: number; cols: number; cellSize: number }) {
  const { theme } = useUnistyles()
  const reduced = useReducedMotion()
  const phase = useSharedValue(0)
  const paints = useMemo(() => makePaints(theme), [theme])
  const outer = theme.shape.gridLine.outer
  const width = cols * cellSize + 2 * outer
  const height = rows * cellSize + 2 * outer

  useEffect(() => {
    if (reduced) {
      phase.set(0)
      return
    }
    phase.set(0)
    // Runs on the UI thread, so the shimmer does not wait for the JS thread.
    phase.set(withRepeat(withTiming(1, { duration: SHIMMER_PERIOD * 1000, easing: Easing.linear }), -1, false))
    return () => cancelAnimation(phase)
  }, [phase, reduced])

  const picture = useDerivedValue(() => {
    const currentPhase = phase.value
    return createPicture((canvas: SkCanvas) => {
      'worklet'
      canvas.drawRect(Skia.XYWHRect(0, 0, width, height), paints.frame)
      canvas.drawRect(Skia.XYWHRect(outer, outer, width - 2 * outer, height - 2 * outer), paints.fill)
      const half = paints.line.getStrokeWidth() / 2
      for (let r = 1; r < rows; r++) {
        const y = outer + r * cellSize - half
        canvas.drawRect(Skia.XYWHRect(outer, y, cols * cellSize, paints.line.getStrokeWidth()), paints.line)
      }
      for (let c = 1; c < cols; c++) {
        const x = outer + c * cellSize - half
        canvas.drawRect(Skia.XYWHRect(x, outer, paints.line.getStrokeWidth(), rows * cellSize), paints.line)
      }
      if (!reduced) {
        const centre = -SHIMMER_WIDTH + currentPhase * (1 + 2 * SHIMMER_WIDTH)
        const at = (t: number) => ({ x: outer + cols * cellSize * t, y: outer + rows * cellSize * t })
        const shader = Skia.Shader.MakeLinearGradient(
          at(centre - SHIMMER_WIDTH / 2),
          at(centre + SHIMMER_WIDTH / 2),
          [
            Float32Array.of(paints.accent[0]!, paints.accent[1]!, paints.accent[2]!, 0),
            Float32Array.of(paints.accent[0]!, paints.accent[1]!, paints.accent[2]!, 1),
            Float32Array.of(paints.accent[0]!, paints.accent[1]!, paints.accent[2]!, 0),
          ],
          [0, 0.5, 1],
          TileMode.Clamp,
        )
        paints.shimmer.setShader(shader)
        paints.shimmer.setAlphaf(SHIMMER_PEAK)
        canvas.drawRect(Skia.XYWHRect(outer, outer, cols * cellSize, rows * cellSize), paints.shimmer)
      }
    })
  })

  return (
    <Canvas testID="tectonic-loading-canvas" style={{ width, height }} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  )
}

/** Shows the empty grid at the chosen size with the scan shimmer while generation runs. No spinner or Cancel button. */
export function LoadingGrid({ target }: LoadingGridProps) {
  const intl = useIntl()
  const { theme } = useUnistyles()
  const boardRef = useRef<View>(null)
  const [space, setSpace] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const box = boardRef.current?.getBoundingClientRect?.()
    if (box !== undefined) setSpace({ width: box.width, height: box.height })
  }, [])
  const measure = ({ nativeEvent }: LayoutChangeEvent) => setSpace(nativeEvent.layout)
  const outer = theme.shape.gridLine.outer
  const cellSize = target === null ? 0 : cellSizeIn(space.width, space.height, target, 2 * outer)

  return (
    // overFullScreen: with fullScreen, iOS takes the screen below out of the window. react-native-screens then holds back
    // the push of the game until the cover goes.
    <Modal
      visible={target !== null}
      transparent={false}
      presentationStyle="overFullScreen"
      animationType="fade"
      onRequestClose={() => undefined}
    >
      {target !== null && (
        <View
          testID="tectonic-loading-grid"
          accessibilityLiveRegion="polite"
          accessibilityLabel={intl.formatMessage(
            { id: 'tectonic.loading.label' },
            { rows: target.rows, cols: target.cols },
          )}
          style={styles.screen}
        >
          {/* Android can lay out the Modal without the navigation area. The underlay covers that gap. */}
          <View testID="tectonic-loading-underlay" style={styles.underlay} />
          <Text style={styles.caption}>
            {intl.formatMessage(
              { id: 'tectonic.game.caption' },
              {
                level: intl.formatMessage({ id: LEVEL_LABELS[target.level] }),
                rows: target.rows,
                cols: target.cols,
              },
            )}
          </Text>
          <View ref={boardRef} testID="tectonic-loading-board" style={styles.board} onLayout={measure}>
            {cellSize > 0 && <ShimmerGridCanvas rows={target.rows} cols={target.cols} cellSize={cellSize} />}
          </View>
        </View>
      )}
    </Modal>
  )
}
