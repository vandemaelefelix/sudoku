import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, Pressable, Text, View, type LayoutChangeEvent } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDecay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { Icon } from '@/components/Icon'
import { BoardEdgeFade } from '@/gameKit/components/BoardEdgeFade'
import { BoardMinimap } from '@/gameKit/components/BoardMinimap'
import {
  CAMERA_ANIM_MS,
  MINIMAP_SHOW_SCALE,
  TOUCH_PAN,
  TOUCH_PINCH,
  TOUCH_TAP,
  ZOOM_ACTIVE_THRESHOLD,
  ZOOM_PAN_MIN_DISTANCE_PT,
  ZOOM_SNAP_FIT_THRESHOLD,
} from '@/gameKit/constants/boardCamera.constants'
import { holdControls, releaseControls, useFadingControls } from '@/gameKit/hooks/useFadingControls'
import {
  cameraRange,
  cellAtPoint,
  cellsTooSmall,
  clampCamera,
  FIT_CAMERA,
  focusRegionCamera,
  isCellCovered,
  isZoomEnabled,
  minimapCorner,
  panToShowCells,
  showCellsCamera,
  visibleHeight,
  zoomAroundPoint,
  type BoardGeometry,
  type Camera,
  type MinimapCorner,
} from '@/gameKit/utils/boardCamera.utils'
import { zoomHintStore } from '@/gameKit/zoomHintStore'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useSettingValue } from '@/preferences/hooks/useSettingValue'
import { easeInOut } from '@/utils/motion.utils'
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
  /** A tap on a cell that is too small to select it directly. It does not run for the selected cell: a second tap deselects. */
  onTapCell?: ((cell: number) => void) | undefined
  /**
   * Points at the bottom of the viewport that another view covers. With a number, the board can pan also when it is
   * not zoomable, so that nothing stays under that view.
   */
  bottomInset?: number | undefined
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
  pannable: boolean
  tapFocus: boolean
  reduceMotion: SharedValue<boolean>
  scale: SharedValue<number>
  tx: SharedValue<number>
  ty: SharedValue<number>
  /** The target of the last move from code, or null once a gesture has the camera. */
  goal: SharedValue<Camera | null>
  panStartTx: SharedValue<number>
  panStartTy: SharedValue<number>
  minimapOn: SharedValue<boolean>
  lastScale: SharedValue<number>
  lastFocalX: SharedValue<number>
  lastFocalY: SharedValue<number>
  lastPointers: SharedValue<number>
  held: SharedValue<number>
  touches: SharedValue<number>
  /** The momentum animations that still run, one per axis. */
  flings: SharedValue<number>
  /** True when the touch that is down stopped a fling, so it is no tap. */
  swallowTap: SharedValue<boolean>
  onFlingChange(flinging: boolean): void
  onScaleChange(scaleValue: number): void
  onMinimapUpdate(scaleValue: number, txValue: number, tyValue: number): void
  onUserCameraChange(): void
  onTapAt(x: number, y: number): void
}

function buildBoardGestures({
  geometry,
  pannable,
  tapFocus,
  reduceMotion,
  scale,
  tx,
  ty,
  goal,
  panStartTx,
  panStartTy,
  minimapOn,
  lastScale,
  lastFocalX,
  lastFocalY,
  lastPointers,
  held,
  touches,
  flings,
  swallowTap,
  onFlingChange,
  onScaleChange,
  onMinimapUpdate,
  onUserCameraChange,
  onTapAt,
}: GestureParams) {
  const report = () => {
    'worklet'
    scheduleOnRN(onScaleChange, scale.get())
    scheduleOnRN(onMinimapUpdate, scale.get(), tx.get(), ty.get())
  }

  // A finger takes over from a running move, so the board never fights it.
  const stopMoving = () => {
    'worklet'
    cancelAnimation(scale)
    cancelAnimation(tx)
    cancelAnimation(ty)
    if (goal.get() === null) return
    goal.set(null)
    report()
  }

  const touchDown = (bit: number) => {
    'worklet'
    // The first gesture of a touch reads this, before the pan or the pinch stops the fling.
    if (held.get() === 0) swallowTap.set(flings.get() > 0)
    holdControls(held, touches, bit)
  }

  // One axis of a fling ended: it came to rest, or something stopped it.
  const endFling = () => {
    'worklet'
    flings.set(Math.max(0, flings.get() - 1))
    report()
    if (flings.get() === 0) scheduleOnRN(onFlingChange, false)
  }

  const applyCamera = (target: Camera, animate: boolean) => {
    'worklet'
    goal.set(target)
    if (animate && !reduceMotion.get()) {
      const timing = { duration: CAMERA_ANIM_MS, easing: easeInOut }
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
    .onBegin(() => {
      touchDown(TOUCH_TAP)
    })
    .onFinalize(() => {
      releaseControls(held, TOUCH_TAP)
    })
    .onEnd((event, success) => {
      if (!success || !tapFocus || swallowTap.get()) return
      scheduleOnRN(onTapAt, event.x, event.y)
    })

  // The anchors come from onStart: on Android, onBegin reports the first finger as the focal point.
  const pinch = Gesture.Pinch()
    .enabled(isZoomEnabled(geometry.cellSize))
    .onBegin(() => {
      touchDown(TOUCH_PINCH)
      stopMoving()
    })
    .onFinalize(() => {
      releaseControls(held, TOUCH_PINCH)
    })
    .onStart((event) => {
      lastScale.set(event.scale)
      lastFocalX.set(event.focalX)
      lastFocalY.set(event.focalY)
      lastPointers.set(event.numberOfPointers)
    })
    .onUpdate((event) => {
      if (geometry.viewportWidth <= 0 || geometry.viewportHeight <= 0) return
      // The focal point jumps when a finger lifts or lands, so that frame only moves the anchors.
      if (event.numberOfPointers >= 2 && event.numberOfPointers === lastPointers.get()) {
        const moved: Camera = {
          scale: scale.get(),
          tx: tx.get() + (event.focalX - lastFocalX.get()),
          ty: ty.get() + (event.focalY - lastFocalY.get()),
        }
        const next = zoomAroundPoint(
          moved,
          (moved.scale * event.scale) / lastScale.get(),
          event.focalX,
          event.focalY,
          geometry,
        )
        scale.set(next.scale)
        tx.set(next.tx)
        ty.set(next.ty)
        revealMinimap()
      }
      lastScale.set(event.scale)
      lastFocalX.set(event.focalX)
      lastFocalY.set(event.focalY)
      lastPointers.set(event.numberOfPointers)
    })
    .onEnd(() => {
      scheduleOnRN(onUserCameraChange)
      const current = { scale: scale.get(), tx: tx.get(), ty: ty.get() }
      if (current.scale < ZOOM_SNAP_FIT_THRESHOLD) {
        applyCamera(clampCamera(FIT_CAMERA, geometry), true)
        return
      }
      applyCamera(clampCamera(current, geometry), false)
    })

  const pan = Gesture.Pan()
    .maxPointers(1)
    .minDistance(ZOOM_PAN_MIN_DISTANCE_PT)
    .enabled(pannable)
    .onBegin(() => {
      touchDown(TOUCH_PAN)
      stopMoving()
    })
    .onFinalize(() => {
      releaseControls(held, TOUCH_PAN)
    })
    .onStart(() => {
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
    .onEnd((event, success) => {
      scheduleOnRN(onUserCameraChange)
      const velocityX = event?.velocityX ?? 0
      const velocityY = event?.velocityY ?? 0
      // A second finger cancels the pan: the pinch has the camera then, and there is no momentum.
      if (success === false || reduceMotion.get() || (velocityX === 0 && velocityY === 0)) {
        applyCamera(clampCamera({ scale: scale.get(), tx: tx.get(), ty: ty.get() }, geometry), false)
        return
      }
      const range = cameraRange(scale.get(), geometry)
      flings.set(2)
      scheduleOnRN(onFlingChange, true)
      tx.set(withDecay({ velocity: velocityX, clamp: [range.minTx, range.maxTx] }, endFling))
      ty.set(withDecay({ velocity: velocityY, clamp: [range.minTy, range.maxTy] }, endFling))
    })

  // The pinch also follows the fingers, so a two-finger drag needs no pan of its own.
  return Gesture.Simultaneous(tap, pinch, pan)
}

/**
 * Adds pinch, pan and tap-to-focus zoom around a board when the fit cell is under 32 pt.
 * Otherwise it renders its children unchanged with no gesture handlers or controls, unless bottomInset is a number.
 * While a cell on the screen is under 32 pt, a tap zooms to the area around it and selects the cell. Above that size,
 * a tap reaches the cell.
 */
export function ZoomableBoard({
  fitCell,
  rows,
  cols,
  outer,
  selectedCell = null,
  selectionFromTap = false,
  onTapCell,
  bottomInset,
  areaOf,
  focusCells = null,
  focusKey = null,
  overlay,
  children,
  testID = 'zoomable-board',
}: ZoomableBoardProps) {
  const intl = useIntl()
  const zoomable = isZoomEnabled(fitCell)
  const enabled = zoomable || (bottomInset !== undefined && fitCell > 0)
  const hintSeen = useSettingValue(zoomHintStore)
  const viewportRef = useRef<View>(null)
  const [viewport, setViewport] = useState({ width: 0, height: 0 })
  const [scaleNow, setScaleNow] = useState(1)
  const [minimapVisible, setMinimapVisible] = useState(false)
  const [screenReader, setScreenReader] = useState(false)
  const [syncedCamera, setSyncedCamera] = useState<Camera>(FIT_CAMERA)
  const zoomed = scaleNow > ZOOM_ACTIVE_THRESHOLD
  const tapFocus = zoomable && cellsTooSmall(fitCell, scaleNow)

  const reduceMotion = useSharedValue(useReducedMotion())
  const scale = useSharedValue(1)
  const tx = useSharedValue(0)
  const ty = useSharedValue(0)
  const goal = useSharedValue<Camera | null>(null)
  const panStartTx = useSharedValue(0)
  const panStartTy = useSharedValue(0)
  const minimapOn = useSharedValue(false)
  const lastScale = useSharedValue(1)
  const lastFocalX = useSharedValue(0)
  const lastFocalY = useSharedValue(0)
  const lastPointers = useSharedValue(0)
  const controls = useFadingControls(scale, tx, ty, reduceMotion)
  const flings = useSharedValue(0)
  const swallowTap = useSharedValue(false)
  // While a fling runs, the touch that stops it must not press a cell.
  const [flinging, setFlinging] = useState(false)

  useEffect(() => {
    let mounted = true
    const apply = (on: boolean) => {
      if (mounted) reduceMotion.set(on)
    }
    AccessibilityInfo.isReduceMotionEnabled()
      .then(apply)
      .catch(() => undefined)
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', apply)
    const applyScreenReader = (on: boolean) => {
      if (mounted) setScreenReader(on)
    }
    AccessibilityInfo.isScreenReaderEnabled()
      .then(applyScreenReader)
      .catch(() => undefined)
    const screenReaderSubscription = AccessibilityInfo.addEventListener('screenReaderChanged', applyScreenReader)
    return () => {
      mounted = false
      subscription.remove()
      screenReaderSubscription.remove()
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
      bottomInset: bottomInset ?? 0,
    }),
    [viewport.width, viewport.height, boardWidth, boardHeight, rows, cols, fitCell, outer, bottomInset],
  )
  const covered = geometry.bottomInset! > 0 && boardHeight * scaleNow > visibleHeight(geometry) + 0.5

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
      setSyncedCamera((current) =>
        current.scale === scaleValue && current.tx === txValue && current.ty === tyValue
          ? current
          : { scale: scaleValue, tx: txValue, ty: tyValue },
      )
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

  // Where the camera is going. During a move from code the shared values hold a frame on the way, so two moves in one
  // commit would start from it and undo each other.
  const cameraNow = useCallback(
    (): Camera => goal.get() ?? { scale: scale.get(), tx: tx.get(), ty: ty.get() },
    [goal, scale, tx, ty],
  )

  const moveCamera = useCallback(
    (target: Camera, animate: boolean) => {
      goal.set(target)
      if (animate && !reduceMotion.get()) {
        const timing = { duration: CAMERA_ANIM_MS, easing: easeInOut }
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
    [goal, reduceMotion, scale, syncMinimap, syncScale, tx, ty],
  )

  const onDragStart = useCallback(() => {
    goal.set(null)
    dismissHint()
  }, [dismissHint, goal])

  const onDragEnd = useCallback(() => {
    syncScale(scale.get())
    syncMinimap(scale.get(), tx.get(), ty.get())
  }, [scale, syncMinimap, syncScale, tx, ty])

  const onFit = useCallback(() => {
    dismissHint()
    moveCamera(clampCamera(FIT_CAMERA, geometry), true)
  }, [dismissHint, geometry, moveCamera])

  const onTapAt = useCallback(
    (x: number, y: number) => {
      const current: Camera = { scale: scale.get(), tx: tx.get(), ty: ty.get() }
      const cell = cellAtPoint(current, geometry, x, y)
      if (cell === null) return
      if (cell !== selectedCell) onTapCell?.(cell)
      const area = areaOf?.(cell) ?? null
      if (area === null || area.length === 0) return
      dismissHint()
      moveCamera(focusRegionCamera(area, geometry), true)
    },
    [areaOf, dismissHint, geometry, moveCamera, onTapCell, scale, selectedCell, tx, ty],
  )

  useEffect(() => {
    if (!enabled || geometry.viewportWidth <= 0 || geometry.viewportHeight <= 0) return
    const current = cameraNow()
    const clamped = clampCamera(current, geometry)
    if (clamped.scale !== current.scale || clamped.tx !== current.tx || clamped.ty !== current.ty) {
      moveCamera(clamped, true)
    }
  }, [cameraNow, enabled, geometry, moveCamera])

  useEffect(() => {
    if (!enabled || selectedCell === null || geometry.viewportWidth <= 0 || geometry.viewportHeight <= 0) return
    const current = cameraNow()
    // A tapped cell is in view already, unless the view over the board grew over it.
    if (selectionFromTap && !isCellCovered(current, selectedCell, geometry)) return
    const next = panToShowCells(current, [selectedCell], geometry)
    if (next.tx !== current.tx || next.ty !== current.ty) {
      moveCamera(next, true)
    }
  }, [cameraNow, enabled, geometry, moveCamera, selectedCell, selectionFromTap])

  const lastFocusSignature = useRef<string | null>(null)
  useEffect(() => {
    if (!enabled || geometry.viewportWidth <= 0 || geometry.viewportHeight <= 0) return
    if (focusCells === null || focusCells.length === 0) {
      lastFocusSignature.current = null
      return
    }
    // With the inset: a view that grows over the highlighted cells brings them into view again.
    const signature = `${focusKey ?? ''}:${focusCells.join(',')}:${geometry.bottomInset}`
    if (lastFocusSignature.current === signature) return
    lastFocusSignature.current = signature
    const current = cameraNow()
    const next = showCellsCamera(current, focusCells, geometry)
    if (next.scale !== current.scale || next.tx !== current.tx || next.ty !== current.ty) {
      moveCamera(next, true)
    }
  }, [cameraNow, enabled, focusCells, focusKey, geometry, moveCamera])

  const gesture = useMemo(
    () =>
      buildBoardGestures({
        geometry,
        pannable: zoomed || covered,
        tapFocus,
        reduceMotion,
        scale,
        tx,
        ty,
        goal,
        panStartTx,
        panStartTy,
        minimapOn,
        lastScale,
        lastFocalX,
        lastFocalY,
        lastPointers,
        held: controls.held,
        touches: controls.touches,
        flings,
        swallowTap,
        onFlingChange: setFlinging,
        onScaleChange: syncScale,
        onMinimapUpdate: syncMinimap,
        onUserCameraChange: dismissHint,
        onTapAt,
      }),
    [
      controls.held,
      controls.touches,
      covered,
      flings,
      swallowTap,
      dismissHint,
      geometry,
      goal,
      lastFocalX,
      lastFocalY,
      lastPointers,
      lastScale,
      minimapOn,
      onTapAt,
      panStartTx,
      panStartTy,
      reduceMotion,
      scale,
      syncMinimap,
      syncScale,
      tapFocus,
      tx,
      ty,
      zoomed,
    ],
  )

  const fitShown = controls.shown || screenReader
  const fitStyle = useAnimatedStyle(() => ({ opacity: screenReader ? 1 : controls.opacity.get() }))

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
              pointerEvents={tapFocus || flinging ? 'none' : 'auto'}
              style={[styles.content, boardStyle]}
            >
              {children}
            </Animated.View>
            <BoardEdgeFade geometry={geometry} scale={scale} tx={tx} ty={ty} />
            {zoomable && !hintSeen && (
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
          <Animated.View
            testID={`${testID}-fit-place`}
            pointerEvents={fitShown ? 'auto' : 'none'}
            style={[styles.fitPlace, fitStyle]}
          >
            <Pressable
              testID={`${testID}-fit`}
              accessibilityRole="button"
              accessibilityLabel={intl.formatMessage({ id: 'board.zoom.fit' })}
              onPress={onFit}
              style={({ pressed }) => [styles.fit, pressed && styles.fitPressed]}
            >
              <View style={styles.fitBackdrop} />
              <Icon name="fit" tone="text" />
            </Pressable>
          </Animated.View>
        )}
        <BoardMinimap
          geometry={geometry}
          scale={scale}
          tx={tx}
          ty={ty}
          opacity={controls.opacity}
          shown={controls.shown}
          held={controls.held}
          touches={controls.touches}
          visible={minimapVisible}
          corner={minimapCornerValue}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          testID={`${testID}-minimap`}
        />
      </View>
    </View>
  )
}
