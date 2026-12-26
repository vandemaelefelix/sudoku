import { useEffect, useMemo, useRef, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { Canvas, createPicture, Picture } from '@shopify/react-native-skia'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { colourTectonicRegions, TECTONIC_TINT_COUNT } from '@sudoku/core'
import { growAreas } from '@/home/utils/areaPreview.utils'
import { cellSide, halfFor, ringGroups, sideFor, waveLength, waveStagger } from '@/home/utils/boardPreview.utils'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { easeOut } from '@/utils/motion.utils'
import {
  AREAS_OFF_MS,
  BOX_HEIGHT_SHARE,
  BOX_MAX_SIDE,
  CALM_FADE_MS,
  CELL_MOVE_MS,
  HANDLE_MARK_SIZE,
  HANDLE_TOUCH_SIZE,
  HOLD_DELAY_MS,
  NEW_CELL_MS,
  OPEN_DELAY_MS,
  RELEASE_DELAY_MS,
  STEP_DELAY_MS,
  TINT_SEARCH_STEPS,
} from './BoardPreview.constants'
import { styles } from './BoardPreview.styles'
import { drawBoard, makePaints, makeScene, type BoardSize, type Scene } from './drawBoard'

type BoardPreviewProps = {
  rows: number
  cols: number
  maxRegionSize: number
  onResize(size: { rows: number; cols: number }): void
  /** The sheet must not scroll while the finger holds the handle. */
  onDragChange(dragging: boolean): void
}

/** A fade keeps its duration with Reduce Motion: it moves nothing. */
const fadeTiming = (duration: number) => ({ duration, easing: Easing.linear, reduceMotion: ReduceMotion.Never })

function makeHolder<Value>(initial: Value) {
  let value = initial
  return {
    read: () => value,
    write(next: Value) {
      value = next
    },
  }
}

/** x and y: how far the finger is from where it went down, in points. */
function makeResizeGesture(on: { onStart(): void; onMove(x: number, y: number): void; onEnd(): void }) {
  return (
    Gesture.Pan()
      .runOnJS(true)
      // The drag starts on touch, so that the ScrollView of the sheet cannot take a vertical drag first.
      .minDistance(0)
      .onStart(on.onStart)
      .onUpdate(({ translationX, translationY }) => on.onMove(translationX, translationY))
      .onFinalize(on.onEnd)
  )
}

/** The areas on screen or on their way out. stale: the size changed after they were made. */
type Shown = { rows: number; cols: number; max: number; stale: boolean }

/**
 * The example board of the Custom sheet: the chosen rows x cols with random areas, on one canvas (ADR-036). The corner
 * handle resizes it from the middle. It is decoration, so screen readers skip it: the steppers give the same control.
 */
export function BoardPreview({ rows, cols, maxRegionSize, onResize, onDragChange }: BoardPreviewProps) {
  const { theme } = useUnistyles()
  const haptics = useHaptics()
  const calm = useReducedMotion()
  const window = useWindowDimensions()
  const box = Math.round(
    Math.min(
      BOX_MAX_SIDE,
      Math.min(window.width, theme.size.content) - 2 * theme.space.xl,
      window.height * BOX_HEIGHT_SHARE,
    ),
  )
  // The handle stays inside the box on the largest board: Android gets no touch outside the parent.
  const maxHalf = (box - HANDLE_TOUCH_SIZE) / 2
  const paints = useMemo(() => makePaints(theme), [theme])
  const target = cellSide(rows, cols, maxHalf)

  const cell = useSharedValue(target)
  const size = useSharedValue<BoardSize>({ rows, cols, fromRows: rows, fromCols: cols })
  const age = useSharedValue(NEW_CELL_MS)
  const wave = useSharedValue(0)
  const areas = useSharedValue(1)
  const scene = useSharedValue<Scene | null>(null)
  const previous = useSharedValue<Scene | null>(null)

  useEffect(() => {
    cell.set(calm ? target : withTiming(target, { duration: CELL_MOVE_MS, easing: easeOut }))
  }, [cell, target, calm])

  const lastSize = useRef({ rows, cols })
  useEffect(() => {
    const from = lastSize.current
    if (from.rows === rows && from.cols === cols) return
    lastSize.current = { rows, cols }
    size.set({ rows, cols, fromRows: from.rows, fromCols: from.cols })
    age.set(0)
    age.set(withTiming(NEW_CELL_MS, fadeTiming(NEW_CELL_MS)))
  }, [rows, cols, size, age])

  const [dragging, setDragging] = useState(false)
  const shown = useRef<Shown | null>(null)
  // A copy on this thread: to read a shared value here blocks until the UI thread answers.
  const made = useRef<Scene | null>(null)
  const held = useRef(false)
  useEffect(() => {
    const released = held.current && !dragging
    held.current = dragging
    const last = shown.current
    const resized = last !== null && (last.stale || last.rows !== rows || last.cols !== cols)
    if (last !== null && !resized && last.max === maxRegionSize) return
    if (resized && !last.stale) {
      last.stale = true
      // Else the areas that the scene replaced show through during the fade.
      previous.set(null)
      areas.set(withTiming(0, fadeTiming(AREAS_OFF_MS)))
    }
    let delay = 0
    if (last === null) delay = OPEN_DELAY_MS
    else if (resized) delay = dragging ? HOLD_DELAY_MS : released ? RELEASE_DELAY_MS : STEP_DELAY_MS
    const timer = setTimeout(() => {
      const layout = growAreas(rows, cols, maxRegionSize)
      const stagger = waveStagger(rows, cols)
      const groups = ringGroups(layout, colourTectonicRegions(layout, TECTONIC_TINT_COUNT, TINT_SEARCH_STEPS))
      const length = calm ? CALM_FADE_MS : waveLength(groups.at(-1)!.ring, stagger)
      const next = makeScene(rows, cols, stagger, groups)
      // The order matters: the UI thread must not draw the new areas with the old time.
      wave.set(0)
      previous.set(shown.current?.stale === false ? made.current : null)
      scene.set(next)
      made.current = next
      areas.set(1)
      wave.set(withTiming(length, fadeTiming(length)))
      shown.current = { rows, cols, max: maxRegionSize, stale: false }
    }, delay)
    return () => clearTimeout(timer)
  }, [rows, cols, maxRegionSize, dragging, calm, wave, areas, scene, previous])

  const picture = useDerivedValue(() => {
    const frame = {
      cell: cell.value,
      size: size.value,
      age: age.value,
      wave: wave.value,
      areas: areas.value,
      scene: scene.value,
      previous: previous.value,
      calm,
    }
    return createPicture((canvas) => {
      'worklet'
      drawBoard(canvas, frame, paints, box)
    })
  })

  const handleStyle = useAnimatedStyle(() => {
    const half = (box - HANDLE_TOUCH_SIZE) / 2
    return {
      transform: [
        { translateX: half + (size.value.cols * cell.value) / 2 },
        { translateY: half + (size.value.rows * cell.value) / 2 },
      ],
    }
  })

  // The half sizes of the board when the finger went down, and the last size that the drag gave.
  // A plain variable of this thread, not a shared value: on Android, get() on this thread returns the old value until the UI thread ran the set().
  const [drag] = useState(() => makeHolder({ halfRows: 0, halfCols: 0, rows, cols }))
  const gesture = makeResizeGesture({
    onStart: () => {
      drag.write({ halfRows: halfFor(rows, maxHalf), halfCols: halfFor(cols, maxHalf), rows, cols })
      setDragging(true)
      onDragChange(true)
    },
    onMove: (x, y) => {
      // The board grows from its middle, so the half size grows as far as the finger moves.
      const state = drag.read()
      const nextRows = sideFor(state.halfRows + y, maxHalf)
      const nextCols = sideFor(state.halfCols + x, maxHalf)
      if (nextRows === state.rows && nextCols === state.cols) return
      drag.write({ ...state, rows: nextRows, cols: nextCols })
      haptics.play('tap')
      onResize({ rows: nextRows, cols: nextCols })
    },
    onEnd: () => {
      setDragging(false)
      onDragChange(false)
    },
  })

  return (
    <View
      testID="tectonic-custom-grid-box"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.box, { width: box, height: box }]}
    >
      <Canvas testID="tectonic-custom-grid" style={{ width: box, height: box }} pointerEvents="none">
        <Picture picture={picture} />
      </Canvas>
      <GestureDetector gesture={gesture}>
        <Animated.View
          testID="tectonic-custom-handle"
          style={[styles.handle, { width: HANDLE_TOUCH_SIZE, height: HANDLE_TOUCH_SIZE }, handleStyle]}
        >
          <View style={[styles.mark, { width: HANDLE_MARK_SIZE, height: HANDLE_MARK_SIZE }]} />
        </Animated.View>
      </GestureDetector>
    </View>
  )
}
