import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, Pressable, Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native'
import { BlurTargetView } from 'expo-blur'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDecay,
  withSpring,
  withTiming,
  type SharedValue,
  ReduceMotion,
  withDelay,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { Icon } from '@/components/Icon'
import { BoardBlur, type BlurCover } from '@/gameKit/components/BoardBlur'
import { BoardEdgeFade } from '@/gameKit/components/BoardEdgeFade'
import { BoardMinimap } from '@/gameKit/components/BoardMinimap'
import { TapMarkContext } from '@/gameKit/components/TapMark'
import {
  CAMERA_ANIM_MS,
  PRESS_HOLD_MS,
  MINIMAP_SHOW_SCALE,
  PAN_RETURN_MS,
  PAN_SPRING_RATE,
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
  isPointOnMinimap,
  panToShowCells,
  showCellsCamera,
  hintCellsCamera,
  stretchPan,
  flingIntoLimit,
  unstretchPan,
  visibleHeight,
  zoomAroundPoint,
  type BoardGeometry,
  type Camera,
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
  /** Points that the screen pads the board on each side. The zoomable board reaches over them, to the screen edges. */
  bleed?: number | undefined
  /**
   * The board runs on above and below the viewport to the screen edges, behind a blur. The parent draws this view under
   * the views above and below it. Without it, the board ends at the viewport with a fade.
   */
  blurred?: boolean | undefined
  /** Selected cell index, or null when no cell is selected. */
  selectedCell?: number | null | undefined
  /** True when the latest selection came from a direct tap on the board. Direct taps do not auto-pan. */
  selectionFromTap?: boolean | undefined
  /** A tap on a cell that is too small to select it directly. It does not run for the selected cell: a second tap deselects. */
  onTapCell?: ((cell: number) => void) | undefined
  /** A tap marks its cell at once, before the board renders the selection. Only for a board where each tap selects a cell. */
  marksTaps?: boolean | undefined
  /**
   * Points at the bottom of the viewport that another view covers. With a number, the board can pan also when it is
   * not zoomable, so that nothing stays under that view.
   */
  bottomInset?: number | undefined
  /** The cells of the area around a cell. While the cells are too small to tap, a tap zooms to this area. */
  areaOf?: ((cell: number) => readonly number[] | null) | undefined
  /** Cells highlighted by a hint or check. When outside the view, the camera moves to show them. */
  focusCells?: readonly number[] | null | undefined
  /** The highlighted cells also get a little zoom while they are too small to read well. */
  zoomsToFocus?: boolean | undefined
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
  /** True from a tap behind the minimap until the next pan or pinch. */
  mapDucked: SharedValue<boolean>
  lastScale: SharedValue<number>
  lastFocalX: SharedValue<number>
  lastFocalY: SharedValue<number>
  lastPointers: SharedValue<number>
  held: SharedValue<number>
  /** The gestures of the touch that is down, also those that show no controls. */
  down: SharedValue<number>
  touches: SharedValue<number>
  /** The momentum animations that still run, one per axis. */
  flings: SharedValue<number>
  /** True when the touch that is down stopped a fling, so it is no tap. */
  swallowTap: SharedValue<boolean>
  onFlingChange(flinging: boolean): void
  onScaleChange(scaleValue: number): void
  onMinimapUpdate(scaleValue: number): void
  onUserCameraChange(): void
  onTapAt(x: number, y: number): void
  /** Marks the tapped cell on the UI thread. */
  onPressCell(x: number, y: number): void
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
  mapDucked,
  lastScale,
  lastFocalX,
  lastFocalY,
  lastPointers,
  held,
  down,
  touches,
  flings,
  swallowTap,
  onFlingChange,
  onScaleChange,
  onMinimapUpdate,
  onUserCameraChange,
  onTapAt,
  onPressCell,
}: GestureParams) {
  const report = () => {
    'worklet'
    scheduleOnRN(onScaleChange, scale.get())
    scheduleOnRN(onMinimapUpdate, scale.get())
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
    if (down.get() === 0) swallowTap.set(flings.get() > 0)
    down.set(down.get() | bit)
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
    scheduleOnRN(onMinimapUpdate, target.scale)
  }

  // The minimap shows while the fingers move, not only when they lift. One call per change of visibility keeps the JS thread free.
  const revealMinimap = () => {
    'worklet'
    const show = scale.get() > MINIMAP_SHOW_SCALE
    if (show === minimapOn.get()) return
    minimapOn.set(show)
    scheduleOnRN(onMinimapUpdate, scale.get())
  }

  // One axis after a finger lets go: back from past the limit, a glide, or a soft stop at the limit.
  const settleAxis = (offset: SharedValue<number>, velocity: number, min: number, max: number): number => {
    'worklet'
    const value = offset.get()
    const bound = Math.min(max, Math.max(min, value))
    if (value !== bound) {
      if (reduceMotion.get()) {
        offset.set(bound)
        return 0
      }
      offset.set(withTiming(bound, { duration: PAN_RETURN_MS, easing: easeInOut }, endFling))
      return 1
    }
    if (reduceMotion.get() || velocity === 0 || max <= min) return 0
    const stop = flingIntoLimit(value, velocity, min, max)
    if (stop === null) {
      offset.set(withDecay({ velocity, clamp: [min, max] }, endFling))
      return 1
    }
    const spring = { stiffness: PAN_SPRING_RATE ** 2, damping: 2 * PAN_SPRING_RATE, mass: 1 }
    offset.set(withSpring(stop.limit, { ...spring, velocity: stop.velocity }, endFling))
    return 1
  }

  const settle = (velocityX: number, velocityY: number) => {
    'worklet'
    const range = cameraRange(scale.get(), geometry)
    // The count comes first: an axis that ends at once must not end the fling of the other one.
    flings.set(2)
    const started =
      settleAxis(tx, velocityX, range.minTx, range.maxTx) + settleAxis(ty, velocityY, range.minTy, range.maxTy)
    flings.set(Math.max(0, flings.get() - (2 - started)))
    if (started > 0) scheduleOnRN(onFlingChange, true)
    else report()
  }

  // While the cells are too small, the board takes no touch itself (see pointerEvents), so a tap reaches only this gesture.
  const tap = Gesture.Tap()
    .maxDistance(ZOOM_PAN_MIN_DISTANCE_PT)
    .onBegin((event) => {
      touchDown(TOUCH_TAP)
      // The minimap gets out of the way as soon as a finger comes down behind it.
      if (minimapOn.get() && isPointOnMinimap(event.x, event.y, geometry)) mapDucked.set(true)
    })
    .onFinalize(() => {
      down.set(down.get() & ~TOUCH_TAP)
    })
    .onEnd((event, success) => {
      if (!success || swallowTap.get()) return
      onPressCell(event.x, event.y)
      if (tapFocus) scheduleOnRN(onTapAt, event.x, event.y)
    })

  // The anchors come from onStart: on Android, onBegin reports the first finger as the focal point.
  const pinch = Gesture.Pinch()
    .enabled(isZoomEnabled(geometry.cellSize))
    .onBegin(() => {
      touchDown(TOUCH_PINCH)
      stopMoving()
    })
    .onFinalize(() => {
      down.set(down.get() & ~TOUCH_PINCH)
      releaseControls(held, TOUCH_PINCH)
    })
    .onStart((event) => {
      holdControls(held, touches, TOUCH_PINCH)
      mapDucked.set(false)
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
    .onFinalize((_event, success) => {
      down.set(down.get() & ~TOUCH_PAN)
      releaseControls(held, TOUCH_PAN)
      // A touch can stop the return before it becomes a pan. The board must not stay past its limit.
      if (success === false) settle(0, 0)
    })
    .onStart(() => {
      holdControls(held, touches, TOUCH_PAN)
      mapDucked.set(false)
      const range = cameraRange(scale.get(), geometry)
      panStartTx.set(unstretchPan(tx.get(), range.minTx, range.maxTx))
      panStartTy.set(unstretchPan(ty.get(), range.minTy, range.maxTy))
    })
    .onUpdate((event) => {
      if (geometry.viewportWidth <= 0 || geometry.viewportHeight <= 0) return
      const range = cameraRange(scale.get(), geometry)
      tx.set(stretchPan(panStartTx.get() + event.translationX, range.minTx, range.maxTx))
      ty.set(stretchPan(panStartTy.get() + event.translationY, range.minTy, range.maxTy))
    })
    .onEnd((event, success) => {
      scheduleOnRN(onUserCameraChange)
      // A second finger cancels the pan: the pinch has the camera then, and onFinalize settles the board.
      if (success === false) return
      settle(event?.velocityX ?? 0, event?.velocityY ?? 0)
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
  bleed = 0,
  blurred = false,
  selectedCell = null,
  selectionFromTap = false,
  onTapCell,
  marksTaps = false,
  bottomInset,
  areaOf,
  focusCells = null,
  zoomsToFocus = false,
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
  const blurTargetRef = useRef<View>(null)
  const windowHeight = useWindowDimensions().height
  const [cover, setCover] = useState<BlurCover>({ top: 0, bottom: 0 })
  const [scaleNow, setScaleNow] = useState(1)
  const [minimapVisible, setMinimapVisible] = useState(false)
  const [screenReader, setScreenReader] = useState(false)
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
  const mapDucked = useSharedValue(false)
  const lastScale = useSharedValue(1)
  const lastFocalX = useSharedValue(0)
  const lastFocalY = useSharedValue(0)
  const lastPointers = useSharedValue(0)
  const controls = useFadingControls(scale, tx, ty, reduceMotion)
  const flings = useSharedValue(0)
  const swallowTap = useSharedValue(false)
  const down = useSharedValue(0)
  // The mark of a tap. The selection needs a render of the board, which takes long on a large one.
  const pressedCell = useSharedValue(0)
  const pressAlpha = useSharedValue(0)
  const selectedNow = useSharedValue(selectedCell)
  const staleCell = useSharedValue(-1)
  const tapMark = useMemo(
    () => ({ pressed: pressedCell, alpha: pressAlpha, stale: staleCell }),
    [pressAlpha, pressedCell, staleCell],
  )
  useEffect(() => {
    selectedNow.set(selectedCell)
    pressAlpha.set(0)
    staleCell.set(-1)
  }, [pressAlpha, selectedCell, selectedNow, staleCell])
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

  const measureCover = useCallback(() => {
    const box = viewportRef.current?.getBoundingClientRect?.()
    if (box === undefined || box.height <= 0) return
    const top = Math.max(0, box.y)
    const bottom = Math.max(0, windowHeight - box.y - box.height)
    setCover((current) => (current.top === top && current.bottom === bottom ? current : { top, bottom }))
  }, [windowHeight])

  useLayoutEffect(() => {
    if (!enabled) return
    const box = viewportRef.current?.getBoundingClientRect?.()
    if (box !== undefined && (box.width > 0 || box.height > 0)) {
      setViewport({ width: box.width, height: box.height })
    }
    if (blurred) measureCover()
  }, [blurred, enabled, measureCover])

  const onViewportLayout = useCallback(
    ({ nativeEvent }: LayoutChangeEvent) => {
      setViewport({ width: nativeEvent.layout.width, height: nativeEvent.layout.height })
      if (blurred) measureCover()
    },
    [blurred, measureCover],
  )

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

  const syncMinimap = useCallback((scaleValue: number) => {
    const show = scaleValue > MINIMAP_SHOW_SCALE
    setMinimapVisible((current) => (current === show ? current : show))
  }, [])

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
      scheduleOnRN(syncMinimap, target.scale)
    },
    [goal, reduceMotion, scale, syncMinimap, syncScale, tx, ty],
  )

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

  const onPressCell = useCallback(
    (x: number, y: number) => {
      'worklet'
      if (!marksTaps) return
      const cell = cellAtPoint({ scale: scale.get(), tx: tx.get(), ty: ty.get() }, geometry, x, y)
      // A tap on the selected cell removes the selection, so it gets no mark.
      if (cell === null || cell === selectedNow.get()) return
      pressedCell.set(cell)
      pressAlpha.set(1)
      staleCell.set(selectedNow.get() ?? -1)
      // The old selection comes back together with the end of the mark, when no selection follows.
      staleCell.set(
        withDelay(PRESS_HOLD_MS, withTiming(-1, { duration: 0, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never),
      )
      // It goes by itself when no selection follows, for example on a finished game. It is no motion, so Reduce Motion keeps it.
      pressAlpha.set(
        withDelay(PRESS_HOLD_MS, withTiming(0, { duration: 0, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never),
      )
    },
    [geometry, marksTaps, pressAlpha, pressedCell, scale, selectedNow, staleCell, tx, ty],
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
    const show = zoomsToFocus && zoomable ? hintCellsCamera : showCellsCamera
    const next = show(current, focusCells, geometry)
    if (next.scale !== current.scale || next.tx !== current.tx || next.ty !== current.ty) {
      moveCamera(next, true)
    }
  }, [cameraNow, enabled, focusCells, focusKey, geometry, moveCamera, zoomable, zoomsToFocus])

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
        mapDucked,
        lastScale,
        lastFocalX,
        lastFocalY,
        lastPointers,
        held: controls.held,
        down,
        touches: controls.touches,
        flings,
        swallowTap,
        onFlingChange: setFlinging,
        onScaleChange: syncScale,
        onMinimapUpdate: syncMinimap,
        onUserCameraChange: dismissHint,
        onTapAt,
        onPressCell,
      }),
    [
      controls.held,
      down,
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
      mapDucked,
      onTapAt,
      onPressCell,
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

  const board = (
    <GestureDetector gesture={gesture}>
      <View
        ref={viewportRef}
        testID={`${testID}-viewport`}
        style={[styles.viewport, blurred && styles.unclipped]}
        onLayout={onViewportLayout}
      >
        <Animated.View
          testID={`${testID}-transform`}
          pointerEvents={tapFocus || flinging ? 'none' : 'auto'}
          style={[styles.content, boardStyle]}
        >
          <TapMarkContext value={marksTaps ? tapMark : null}>{children}</TapMarkContext>
        </Animated.View>
        {!blurred && <BoardEdgeFade geometry={geometry} scale={scale} tx={tx} ty={ty} sides={bleed === 0} />}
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
  )

  if (!enabled)
    return (
      <>
        {children}
        {overlay}
      </>
    )

  return (
    <View
      testID={testID}
      style={[styles.root, bleed > 0 && { width: 'auto', alignSelf: 'stretch', marginHorizontal: -bleed }]}
    >
      <View style={styles.viewportWrap}>
        {blurred ? (
          <>
            {/* The padding keeps the viewport where it is. The target itself reaches the screen edges. */}
            <BlurTargetView
              ref={blurTargetRef}
              pointerEvents="box-none"
              style={[styles.blurTarget, { top: -cover.top, bottom: -cover.bottom }]}
            >
              {/* Android clips a child of the target to its own box, so this child is as large as the target. It is a
                  view of React Native, because Unistyles does not update the style of a third-party view. */}
              <View
                pointerEvents="box-none"
                style={[styles.blurContent, { paddingTop: cover.top, paddingBottom: cover.bottom }]}
              >
                {board}
              </View>
            </BlurTargetView>
            <BoardBlur cover={cover} geometry={geometry} scale={scale} tx={tx} ty={ty} target={blurTargetRef} />
          </>
        ) : (
          board
        )}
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
          ducked={mapDucked}
          visible={minimapVisible}
          testID={`${testID}-minimap`}
        />
      </View>
    </View>
  )
}
