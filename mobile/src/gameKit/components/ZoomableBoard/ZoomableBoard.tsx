import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, Pressable, Text, View, type LayoutChangeEvent } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { Icon } from '@/components/Icon'
import { BoardMinimap } from '@/gameKit/components/BoardMinimap'
import {
  CAMERA_ANIM_MS,
  MINIMAP_SHOW_SCALE,
  ZOOM_ACTIVE_THRESHOLD,
  ZOOM_PAN_MIN_DISTANCE_PT,
  ZOOM_SNAP_FIT_THRESHOLD,
} from '@/gameKit/constants/boardCamera.constants'
import {
  cellAtPoint,
  cellsTooSmall,
  clampCamera,
  FIT_CAMERA,
  focusRegionCamera,
  isZoomEnabled,
  minimapCorner,
  panToMinimapPoint,
  panToShowCells,
  showCellsCamera,
  zoomAroundPoint,
  type BoardGeometry,
  type Camera,
  type MinimapCorner,
} from '@/gameKit/utils/boardCamera.utils'
import { zoomHintStore } from '@/gameKit/zoomHintStore'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useSettingValue } from '@/preferences/hooks/useSettingValue'
import { easeOut } from '@/utils/motion.utils'
import { styles } from './ZoomableBoard.styles'

export type ZoomableBoardProps = {
  /** Measured fit cell size in points. Zoom turns on only when 0 < fitCell < 32. */
  fitCell: number
  rows: number
  cols: number
  /** Outer grid frame width in points on each side of the board. */
  outer: number
  /** Selected cell index, or null when no cell is selected. */
  selectedCell?: number | null | undefined
  /** True when the latest selection came from a direct tap on the board. Direct taps do not auto-pan. */
  selectionFromTap?: boolean | undefined
  /** The cells of the area around a cell. While the cells are too small to tap, a tap zooms to this area. */
  areaOf?: ((cell: number) => readonly number[] | null) | undefined
  /** Cells highlighted by a hint or check. When outside the view, the camera moves to show them. */
  focusCells?: readonly number[] | null | undefined
  /** Optional key that forces re-focus when the same cells are highlighted again. */
  focusKey?: string | number | null | undefined
  /** Covers the whole viewport and takes touches at any zoom, for example the pause layer. It does not move with the camera. */
  overlay?: ReactNode
  children: ReactNode
  testID?: string
}

type GestureParams = {
  geometry: BoardGeometry
  zoomed: boolean
  tapFocus: boolean
  reduceMotion: SharedValue<boolean>
  scale: SharedValue<number>
  tx: SharedValue<number>
  ty: SharedValue<number>
  startScale: SharedValue<number>
  startTx: SharedValue<number>
  startTy: SharedValue<number>
  panStartTx: SharedValue<number>
  panStartTy: SharedValue<number>
  minimapOn: SharedValue<boolean>
  pinchFocalX: SharedValue<number>
  pinchFocalY: SharedValue<number>
  onScaleChange(scaleValue: number): void
  onMinimapUpdate(scaleValue: number, txValue: number, tyValue: number): void
  onUserCameraChange(): void
  onTapAt(x: number, y: number): void
}

function buildBoardGestures({
  geometry,
  zoomed,
  tapFocus,
  reduceMotion,
  scale,
  tx,
  ty,
  startScale,
  startTx,
  startTy,
  panStartTx,
  panStartTy,
  minimapOn,
  pinchFocalX,
  pinchFocalY,
  onScaleChange,
  onMinimapUpdate,
  onUserCameraChange,
  onTapAt,
}: GestureParams) {
  const applyCamera = (target: Camera, animate: boolean) => {
    'worklet'
    if (animate && !reduceMotion.get()) {
      const timing = { duration: CAMERA_ANIM_MS, easing: easeOut }
      scale.set(withTiming(target.scale, timing))
      tx.set(withTiming(target.tx, timing))
      ty.set(withTiming(target.ty, timing))
    } else {
      scale.set(target.scale)
      tx.set(target.tx)
      ty.set(target.ty)
    }
    scheduleOnRN(onScaleChange, target.scale)
    scheduleOnRN(onMinimapUpdate, target.scale, target.tx, target.ty)
  }

  // The minimap shows while the fingers move, not only when they lift. One call per change of visibility keeps the JS thread free.
  const revealMinimap = () => {
    'worklet'
    const show = scale.get() > MINIMAP_SHOW_SCALE
    if (show === minimapOn.get()) return
    minimapOn.set(show)
    scheduleOnRN(onMinimapUpdate, scale.get(), tx.get(), ty.get())
  }

  // While the cells are too small, the board takes no touch itself (see pointerEvents), so a tap reaches only this gesture.
  const tap = Gesture.Tap()
    .maxDistance(ZOOM_PAN_MIN_DISTANCE_PT)
    .onEnd((event, success) => {
      if (!success || !tapFocus) return
      scheduleOnRN(onTapAt, event.x, event.y)
    })

  const pinch = Gesture.Pinch()
    .onBegin((event) => {
      startScale.set(scale.get())
      startTx.set(tx.get())
      startTy.set(ty.get())
      pinchFocalX.set(event.focalX)
      pinchFocalY.set(event.focalY)
    })
    .onUpdate((event) => {
      if (geometry.viewportWidth <= 0 || geometry.viewportHeight <= 0) return
      const base: Camera = { scale: startScale.get(), tx: startTx.get(), ty: startTy.get() }
      const zoomedCamera = zoomAroundPoint(
        base,
        base.scale * event.scale,
        pinchFocalX.get(),
        pinchFocalY.get(),
        geometry,
      )
      const next = clampCamera(
        {
          scale: zoomedCamera.scale,
          tx: zoomedCamera.tx + (event.focalX - pinchFocalX.get()),
          ty: zoomedCamera.ty + (event.focalY - pinchFocalY.get()),
        },
        geometry,
      )
      scale.set(next.scale)
      tx.set(next.tx)
      ty.set(next.ty)
      revealMinimap()
    })
    .onEnd(() => {
      scheduleOnRN(onUserCameraChange)
      if (scale.get() < ZOOM_SNAP_FIT_THRESHOLD) {
        applyCamera(FIT_CAMERA, true)
        return
      }
      const next = clampCamera({ scale: scale.get(), tx: tx.get(), ty: ty.get() }, geometry)
      applyCamera(next, false)
    })

  const pan = Gesture.Pan()
    .maxPointers(1)
    .minDistance(ZOOM_PAN_MIN_DISTANCE_PT)
    .enabled(zoomed)
    .onBegin(() => {
      panStartTx.set(tx.get())
      panStartTy.set(ty.get())
    })
    .onUpdate((event) => {
      if (geometry.viewportWidth <= 0 || geometry.viewportHeight <= 0) return
      const next = clampCamera(
        { scale: scale.get(), tx: panStartTx.get() + event.translationX, ty: panStartTy.get() + event.translationY },
        geometry,
      )
      tx.set(next.tx)
      ty.set(next.ty)
    })
    .onEnd(() => {
      scheduleOnRN(onUserCameraChange)
      const next = clampCamera({ scale: scale.get(), tx: tx.get(), ty: ty.get() }, geometry)
      applyCamera(next, false)
    })

  // The pinch also follows the fingers, so a two-finger drag needs no pan of its own.
  return Gesture.Simultaneous(tap, pinch, pan)
}

/**
 * Adds pinch, pan and tap-to-focus zoom around a board when the fit cell is under 32 pt.
 * Otherwise it renders its children unchanged with no gesture handlers or controls.
 * While a cell on the screen is under 32 pt, a tap zooms to the area around it and selects no cell. Above that size,
 * a tap reaches the cell.
 */
export function ZoomableBoard({
  fitCell,
  rows,
  cols,
  outer,
  selectedCell = null,
  selectionFromTap = false,
  areaOf,
  focusCells = null,
  focusKey = null,
  overlay,
  children,
  testID = 'zoomable-board',
}: ZoomableBoardProps) {
  const intl = useIntl()
  const enabled = isZoomEnabled(fitCell)
  const hintSeen = useSettingValue(zoomHintStore)
  const viewportRef = useRef<View>(null)
  const [viewport, setViewport] = useState({ width: 0, height: 0 })
  const [scaleNow, setScaleNow] = useState(1)
  const [minimapVisible, setMinimapVisible] = useState(false)
  const [minimapActivity, setMinimapActivity] = useState(0)
  const [syncedCamera, setSyncedCamera] = useState<Camera>(FIT_CAMERA)
  const zoomed = scaleNow > ZOOM_ACTIVE_THRESHOLD
  const tapFocus = cellsTooSmall(fitCell, scaleNow)

  const reduceMotion = useSharedValue(useReducedMotion())
  const scale = useSharedValue(1)
  const tx = useSharedValue(0)
  const ty = useSharedValue(0)
  const startScale = useSharedValue(1)
  const startTx = useSharedValue(0)
  const startTy = useSharedValue(0)
  const panStartTx = useSharedValue(0)
  const panStartTy = useSharedValue(0)
  const minimapOn = useSharedValue(false)
  const pinchFocalX = useSharedValue(0)
  const pinchFocalY = useSharedValue(0)

  useEffect(() => {
    let mounted = true
    const apply = (on: boolean) => {
      if (mounted) reduceMotion.set(on)
    }
    AccessibilityInfo.isReduceMotionEnabled()
      .then(apply)
      .catch(() => undefined)
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', apply)
    return () => {
      mounted = false
      subscription.remove()
    }
  }, [reduceMotion])

  const boardWidth = cols * fitCell + 2 * outer
  const boardHeight = rows * fitCell + 2 * outer

  useLayoutEffect(() => {
    if (!enabled) return
    const box = viewportRef.current?.getBoundingClientRect?.()
    if (box !== undefined && (box.width > 0 || box.height > 0)) {
      setViewport({ width: box.width, height: box.height })
    }
  }, [enabled])

  const onViewportLayout = useCallback(({ nativeEvent }: LayoutChangeEvent) => {
    setViewport({ width: nativeEvent.layout.width, height: nativeEvent.layout.height })
  }, [])

  const geometry = useMemo<BoardGeometry>(
    () => ({
      viewportWidth: viewport.width,
      viewportHeight: viewport.height,
      boardWidth,
      boardHeight,
      rows,
      cols,
      cellSize: fitCell,
      outer,
    }),
    [viewport.width, viewport.height, boardWidth, boardHeight, rows, cols, fitCell, outer],
  )

  useEffect(() => {
    minimapOn.set(minimapVisible)
  }, [minimapOn, minimapVisible])

  const syncScale = useCallback((scaleValue: number) => {
    setScaleNow((current) => (current === scaleValue ? current : scaleValue))
  }, [])

  const syncMinimap = useCallback((scaleValue: number, txValue: number, tyValue: number) => {
    const show = scaleValue > MINIMAP_SHOW_SCALE
    setMinimapVisible((current) => (current === show ? current : show))
    if (show) {
      setMinimapActivity((count) => count + 1)
      setSyncedCamera({ scale: scaleValue, tx: txValue, ty: tyValue })
    }
  }, [])
  // It follows the selection too, so the minimap leaves a cell that moves under it.
  const minimapCornerValue = useMemo<MinimapCorner>(
    () => minimapCorner(selectedCell, syncedCamera, geometry),
    [geometry, selectedCell, syncedCamera],
  )

  const dismissHint = useCallback(() => {
    if (!zoomHintStore.get()) {
      void zoomHintStore.set(true, { retrySave: true })
    }
  }, [])

  const moveCamera = useCallback(
    (target: Camera, animate: boolean) => {
      if (animate && !reduceMotion.get()) {
        const timing = { duration: CAMERA_ANIM_MS, easing: easeOut }
        scale.set(withTiming(target.scale, timing))
        tx.set(withTiming(target.tx, timing))
        ty.set(withTiming(target.ty, timing))
      } else {
        scale.set(target.scale)
        tx.set(target.tx)
        ty.set(target.ty)
      }
      // The effects below call this. A direct state update there is a render cascade, so the update goes through the worklet runtime.
      scheduleOnRN(syncScale, target.scale)
      scheduleOnRN(syncMinimap, target.scale, target.tx, target.ty)
    },
    [reduceMotion, scale, syncMinimap, syncScale, tx, ty],
  )

  const onMinimapPanTo = useCallback(
    (boardX: number, boardY: number) => {
      const current: Camera = { scale: scale.get(), tx: tx.get(), ty: ty.get() }
      const next = panToMinimapPoint(current, boardX, boardY, geometry)
      dismissHint()
      moveCamera(next, false)
    },
    [dismissHint, geometry, moveCamera, scale, tx, ty],
  )

  const onFit = useCallback(() => {
    dismissHint()
    moveCamera(FIT_CAMERA, true)
  }, [dismissHint, moveCamera])

  const onTapAt = useCallback(
    (x: number, y: number) => {
      const current: Camera = { scale: scale.get(), tx: tx.get(), ty: ty.get() }
      const cell = cellAtPoint(current, geometry, x, y)
      const area = cell === null ? null : (areaOf?.(cell) ?? null)
      if (area === null || area.length === 0) return
      dismissHint()
      moveCamera(focusRegionCamera(area, geometry), true)
    },
    [areaOf, dismissHint, geometry, moveCamera, scale, tx, ty],
  )

  useEffect(() => {
    if (!enabled || geometry.viewportWidth <= 0 || geometry.viewportHeight <= 0) return
    const current: Camera = { scale: scale.get(), tx: tx.get(), ty: ty.get() }
    const clamped = clampCamera(current, geometry)
    if (clamped.scale !== current.scale || clamped.tx !== current.tx || clamped.ty !== current.ty) {
      moveCamera(clamped, false)
    }
  }, [enabled, geometry, moveCamera, scale, tx, ty])

  useEffect(() => {
    if (
      !enabled ||
      selectionFromTap ||
      selectedCell === null ||
      geometry.viewportWidth <= 0 ||
      geometry.viewportHeight <= 0
    ) {
      return
    }
    const current: Camera = { scale: scale.get(), tx: tx.get(), ty: ty.get() }
    const next = panToShowCells(current, [selectedCell], geometry)
    if (next.tx !== current.tx || next.ty !== current.ty) {
      moveCamera(next, true)
    }
  }, [enabled, geometry, moveCamera, scale, selectedCell, selectionFromTap, tx, ty])

  const lastFocusSignature = useRef<string | null>(null)
  useEffect(() => {
    if (!enabled || geometry.viewportWidth <= 0 || geometry.viewportHeight <= 0) return
    if (focusCells === null || focusCells.length === 0) {
      lastFocusSignature.current = null
      return
    }
    const signature = `${focusKey ?? ''}:${focusCells.join(',')}`
    if (lastFocusSignature.current === signature) return
    lastFocusSignature.current = signature
    const current: Camera = { scale: scale.get(), tx: tx.get(), ty: ty.get() }
    const next = showCellsCamera(current, focusCells, geometry)
    if (next.scale !== current.scale || next.tx !== current.tx || next.ty !== current.ty) {
      moveCamera(next, true)
    }
  }, [enabled, focusCells, focusKey, geometry, moveCamera, scale, tx, ty])

  const gesture = useMemo(
    () =>
      buildBoardGestures({
        geometry,
        zoomed,
        tapFocus,
        reduceMotion,
        scale,
        tx,
        ty,
        startScale,
        startTx,
        startTy,
        panStartTx,
        panStartTy,
        minimapOn,
        pinchFocalX,
        pinchFocalY,
        onScaleChange: syncScale,
        onMinimapUpdate: syncMinimap,
        onUserCameraChange: dismissHint,
        onTapAt,
      }),
    [
      dismissHint,
      geometry,
      minimapOn,
      onTapAt,
      panStartTx,
      panStartTy,
      pinchFocalX,
      pinchFocalY,
      reduceMotion,
      scale,
      startScale,
      startTx,
      startTy,
      syncMinimap,
      syncScale,
      tapFocus,
      tx,
      ty,
      zoomed,
    ],
  )

  const boardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.get() }, { translateY: ty.get() }, { scale: scale.get() }],
  }))

  if (!enabled)
    return (
      <>
        {children}
        {overlay}
      </>
    )

  return (
    <View testID={testID} style={styles.root}>
      <View style={styles.viewportWrap}>
        <GestureDetector gesture={gesture}>
          <View ref={viewportRef} testID={`${testID}-viewport`} style={styles.viewport} onLayout={onViewportLayout}>
            <Animated.View
              testID={`${testID}-transform`}
              pointerEvents={tapFocus ? 'none' : 'auto'}
              style={[styles.content, boardStyle]}
            >
              {children}
            </Animated.View>
            {!hintSeen && (
              <Pressable
                testID={`${testID}-hint`}
                accessibilityRole="button"
                accessibilityLabel={intl.formatMessage({ id: 'board.zoom.hintDismiss' })}
                onPress={dismissHint}
                style={styles.hint}
              >
                <Text style={styles.hintText}>{intl.formatMessage({ id: 'board.zoom.hint' })}</Text>
              </Pressable>
            )}
          </View>
        </GestureDetector>
        {overlay !== undefined && (
          <View pointerEvents="box-none" style={styles.overlay}>
            {overlay}
          </View>
        )}
        {zoomed && (
          <Pressable
            testID={`${testID}-fit`}
            accessibilityRole="button"
            accessibilityLabel={intl.formatMessage({ id: 'board.zoom.fit' })}
            onPress={onFit}
            style={({ pressed }) => [styles.fit, pressed && styles.fitPressed]}
          >
            <Icon name="fit" tone="text" />
          </Pressable>
        )}
        <BoardMinimap
          geometry={geometry}
          scale={scale}
          tx={tx}
          ty={ty}
          reduceMotion={reduceMotion}
          visible={minimapVisible}
          corner={minimapCornerValue}
          activity={minimapActivity}
          onPanTo={onMinimapPanTo}
          testID={`${testID}-minimap`}
        />
      </View>
    </View>
  )
}
