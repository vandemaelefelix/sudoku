import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, AppState, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import {
  Camera,
  CommonResolutions,
  useCameraDevice,
  useCameraPermission,
  usePhotoOutput,
} from 'react-native-vision-camera'
import { PanelButton } from '@/components/PanelButton'
import { useIntl } from '@/i18n/hooks/useIntl'
import { type CameraBlock, CameraPermission } from '@/scan/components/CameraPermission'
import { CloseButton } from '@/scan/components/CloseButton'
import { LibraryButton } from '@/scan/components/LibraryButton'
import { TransitionCanvas } from '@/scan/components/TransitionCanvas'
import { BLANK_COLS, BLANK_ROWS, BUTTON_HEIGHT, HELP_HEIGHT } from '@/scan/constants/tectonicRead.constants'
import { EffectCanvas } from '@/scan/effects/components/EffectCanvas'
import { DEFAULT_INDEX } from '@/scan/effects/registry'
import { useFrameTracking } from '@/scan/hooks/useFrameTracking'
import { useImageImport } from '@/scan/hooks/useImageImport'
import { useLiveLattice } from '@/scan/hooks/useLiveLattice'
import { READ_TIMED_OUT_REASON, useTectonicCapture } from '@/scan/hooks/useTectonicCapture'
import { tectonicBoardRect } from '@/scan/utils/tectonicTarget.utils'
import { TECTONIC_DIGIT_DELAY } from '@/scan/constants/transition.constants'
import { digitAlpha, panelAt, SCAN_CURVES, shiftOf, tintAt, transitionAt, wallsAt } from '@/scan/utils/transition.utils'
import {
  createTectonicScanner,
  TECTONIC_NO_GRID,
  type TectonicBoardScan,
  tectonicFastOpencv,
  useTectonicGridDetector,
} from '@/scanner'
import { useScanPlay } from '@/tectonic/hooks/useScanPlay'
import { CorrectionScreen, CorrectionShell } from '@/tectonic/screens/CorrectionScreen'
import { blankScan, type ScanData } from '@/tectonic/utils/correction.utils'
import type { Reveal } from '@/tectonic/utils/reveal.utils'
import { pressedStyles } from '@/theme/pressed.styles'
import { contentInset } from '@/theme/content'
import type { Rect, ViewSize } from '@/utils/geometry.utils'
import { devLog, devWarn, errorMessage } from '@/utils/log.utils'
import { styles } from './TectonicScanScreen.styles'

type Failure = 'noGrid' | 'timeout' | 'other'
type Failed = { failure: Failure; walls: ScanData | null }
type OnDone = Parameters<typeof CorrectionScreen>[0]['onDone']

function failureOf(result: Extract<TectonicBoardScan, { ok: false }>): Failed {
  if (result.reason === TECTONIC_NO_GRID) return { failure: 'noGrid', walls: result.walls }
  if (result.reason === READ_TIMED_OUT_REASON) return { failure: 'timeout', walls: result.walls }
  return { failure: 'other', walls: result.walls }
}

function logRead(result: TectonicBoardScan) {
  const stages = result.timings.map(([stage, took]) => `${stage} ${took} ms`).join(', ')
  devLog(
    'scan',
    `the Tectonic read ended, ok ${result.ok}, confidence ${result.confidence}, stages: ${stages}, attempts: ${JSON.stringify(result.attempts)}, reason: ${result.ok ? 'none' : result.reason}, warnings: ${JSON.stringify(result.warnings)}`,
  )
}

/**
 * The Tectonic scan. The player takes a photo or picks an image, the scanner reads it on the device (SUD-02: no upload, no photo
 * file), and the correction screen appears on the grid in place, as the Sudoku scan does: the transition ends on the board and
 * its digits sweep in. The read always ends: with a scan, with a failure, or with a timeout. A failure shows its reason, a retry
 * and a fix by hand. Fix by hand starts from the measured walls, or from a blank board. A retry mounts a new camera, as the
 * Sudoku retake does: the capture, its lock latch and its transition start new.
 */
export function TectonicScanScreen() {
  const router = useRouter()
  const intl = useIntl()
  const [failed, setFailed] = useState<Failed | null>(null)
  const [manual, setManual] = useState<ScanData | null>(null)
  const [attempt, setAttempt] = useState(0)

  const home = useCallback(() => router.dismissTo('/'), [router])
  const play = useScanPlay()

  if (manual !== null) return <CorrectionScreen scan={manual} onBack={home} onDone={play} />
  if (failed !== null) {
    const reasonId = {
      noGrid: 'tectonic.scan.failure.noGrid',
      timeout: 'tectonic.scan.failure.timeout',
      other: 'tectonic.scan.failure.other',
    } as const
    return (
      <View testID="tectonic-scan-failure" style={styles.centre}>
        <StatusBar style="auto" />
        <Text style={styles.title}>{intl.formatMessage({ id: 'tectonic.scan.failure.title' })}</Text>
        <Text style={styles.reason}>{intl.formatMessage({ id: reasonId[failed.failure] })}</Text>
        <PanelButton
          testID="tectonic-scan-retry"
          label={intl.formatMessage({ id: 'tectonic.scan.retry' })}
          kind="primary"
          onPress={() => {
            setAttempt((count) => count + 1)
            setFailed(null)
          }}
        />
        <PanelButton
          testID="tectonic-scan-fix"
          label={intl.formatMessage({ id: 'tectonic.scan.fix' })}
          kind="second"
          onPress={() => setManual(failed.walls ?? blankScan(BLANK_ROWS, BLANK_COLS))}
        />
        <CloseButton onPress={home} overCamera={false} />
      </View>
    )
  }
  return <TectonicCamera key={attempt} onDone={play} onFailed={setFailed} onHome={home} />
}

function TectonicCamera({
  onDone,
  onFailed,
  onHome,
}: {
  onDone: OnDone
  onFailed: (failed: Failed) => void
  onHome: () => void
}) {
  const intl = useIntl()
  const { theme, rt } = useUnistyles()
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission()
  const device = useCameraDevice('back')
  const window = useWindowDimensions()
  const [isActive, setIsActive] = useState(AppState.currentState === 'active')
  const [view, setView] = useState<ViewSize>({ width: window.width, height: window.height })
  const [boardReady, setBoardReady] = useState(false)
  // Where the correction screen puts its board, once the screen has laid it out. Before that, an estimate.
  const [measured, setMeasured] = useState<Rect | null>(null)
  const photoOutput = usePhotoOutput({
    targetResolution: CommonResolutions.UHD_16_9,
    // Android stills came out overexposed: the thin grid lines vanished and the lattice read as 1x1. A lower exposure and the
    // 'quality' priority fixed it on a OnePlus 6T. Which of the two does it is not measured.
    qualityPrioritization:
      Platform.OS === 'android'
        ? 'quality'
        : device?.supportsSpeedQualityPrioritization === true
          ? 'speed'
          : 'balanced',
  })
  const library = useImageImport()
  const viewSize = useSharedValue<ViewSize>({ width: 0, height: 0 })
  const effect = useSharedValue(DEFAULT_INDEX)
  const { frameOutput, detection, outline, frameQuad } = useFrameTracking(
    viewSize,
    useTectonicGridDetector(tectonicFastOpencv),
  )
  const lattice = useLiveLattice(detection)
  // The transition ends on the board of the correction screen: below its header and help, above its button. The shell of that
  // screen is on view from the first frame of the transition and reports the real place. The estimate serves until then.
  const grid = useMemo(() => {
    const side = contentInset(theme, rt.screen.width)
    const top = rt.insets.top + theme.size.header + 2 * theme.space.sm + HELP_HEIGHT
    const bottom = rt.insets.bottom + theme.space.lg + BUTTON_HEIGHT + theme.space.sm
    const estimate = { x: side, y: top, width: view.width - 2 * side, height: view.height - top - bottom }
    return tectonicBoardRect(view, measured ?? estimate, lattice, theme.shape.gridLine.outer)
  }, [view, measured, rt.insets.top, rt.insets.bottom, rt.screen.width, theme, lattice])
  const session = useTectonicCapture({ photoOutput, grid, detection, viewSize, boardReady })
  const onBoardReady = useCallback(() => setBoardReady(true), [])
  const onBoardSpace = useCallback(
    (next: Rect) =>
      setMeasured((old) =>
        old !== null && old.x === next.x && old.y === next.y && old.width === next.width && old.height === next.height
          ? old
          : next,
      ),
    [],
  )

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => setIsActive(next === 'active'))
    return () => subscription.remove()
  }, [])
  useEffect(() => {
    // Loads the model while the player aims, so the read does not wait for it.
    createTectonicScanner().catch((error: unknown) =>
      devWarn('scan', `the Tectonic model did not load: ${errorMessage(error)}`),
    )
  }, [])
  useEffect(() => {
    if (canRequestPermission) void requestPermission()
  }, [canRequestPermission, requestPermission])

  const { result, phase: capture, origin, clock, resultsAt, crossFade } = session
  // A failed read ends the capture. An ok read waits for the board and the end of the transition.
  useEffect(() => {
    if (result !== null && !result.ok) onFailed(failureOf(result))
  }, [result, onFailed])
  useEffect(() => {
    if (result !== null) logRead(result)
  }, [result])

  // The correction screen reads the transition clock on the UI thread. In the review it has no reveal: everything shows.
  const reveal = useMemo<Reveal | undefined>(
    () =>
      capture === 'review'
        ? undefined
        : {
            clock,
            resultsAt,
            still: crossFade,
            curves: SCAN_CURVES,
            digitAt: (row, col) => {
              'worklet'
              const t = clock.get()
              return digitAlpha(t, row, col, crossFade, shiftOf(t, resultsAt, crossFade) + TECTONIC_DIGIT_DELAY)
            },
            wallsAt: () => {
              'worklet'
              const t = clock.get()
              return wallsAt(t, crossFade, shiftOf(t, resultsAt, crossFade))
            },
            tintAt: () => {
              'worklet'
              const t = clock.get()
              return tintAt(t, crossFade, shiftOf(t, resultsAt, crossFade))
            },
            ringAt: () => {
              'worklet'
              const t = clock.get()
              return tintAt(t, crossFade, shiftOf(t, resultsAt, crossFade))
            },
            titleAt: () => {
              'worklet'
              return transitionAt(clock.get(), crossFade).title
            },
            buttonAt: () => {
              'worklet'
              const t = clock.get()
              return panelAt(t, crossFade, shiftOf(t, resultsAt, crossFade))
            },
          },
    [capture, clock, resultsAt, crossFade],
  )

  const { startImport } = session
  const chooseImage = useCallback(async () => {
    const pick = await library.choose()
    if (pick.kind === 'failed') {
      Alert.alert(
        intl.formatMessage({ id: 'scan.camera.pickFailedTitle' }),
        intl.formatMessage({ id: 'scan.camera.pickFailedMessage' }),
      )
      return
    }
    if (pick.kind === 'picked') startImport(pick.uri)
  }, [library, startImport, intl])

  let block: CameraBlock | null = null
  if (!hasPermission) block = canRequestPermission ? 'waiting' : 'denied'
  else if (device == null) block = 'missing'
  const live = capture === 'live'
  const review = capture === 'review'
  // An import needs no camera, so a player without the permission still sees the transition.
  if (block !== null && live) {
    return (
      <>
        <CameraPermission block={block} deniedMessage="tectonic.scan.denied" onChooseImage={() => void chooseImage()} />
        <CloseButton onPress={onHome} overCamera={false} />
      </>
    )
  }

  return (
    <View
      testID="tectonic-scan-screen"
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent }) => {
        viewSize.set(nativeEvent.layout)
        setView({ width: nativeEvent.layout.width, height: nativeEvent.layout.height })
      }}
    >
      {live && <StatusBar style="light" />}
      {device != null && block === null && !review && (
        <Camera
          style={StyleSheet.absoluteFill}
          device={device}
          // The camera stays on until the photo is an image: a closed camera takes no photo. An import has no use for it.
          isActive={isActive && !session.photoShown && !library.picking && origin === 'camera'}
          outputs={[frameOutput, photoOutput]}
          orientationSource="interface"
          exposure={Platform.OS === 'android' ? Math.max(device.minExposureBias, -1.5) : 0}
        />
      )}
      {live && (
        <Text testID="tectonic-scan-hint" style={styles.hint}>
          {intl.formatMessage({ id: 'tectonic.scan.hint' })}
        </Text>
      )}
      {!live && !review && grid.width > 0 && (
        <TransitionCanvas
          session={session}
          view={viewSize}
          side={grid.width}
          gridHeight={grid.height}
          lattice={lattice}
        />
      )}
      {!review && (
        <EffectCanvas
          outline={outline}
          view={viewSize}
          effect={effect}
          frameQuad={frameQuad}
          session={session}
          lattice={lattice}
        />
      )}
      {!live && (
        <View testID="tectonic-scan-correction" style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {result?.ok === true ? (
            <CorrectionScreen
              scan={result.board}
              reveal={reveal}
              onBoardReady={onBoardReady}
              onBoardSpace={onBoardSpace}
              onBack={onHome}
              onDone={onDone}
            />
          ) : (
            reveal !== undefined && <CorrectionShell reveal={reveal} onBack={onHome} onBoardSpace={onBoardSpace} />
          )}
        </View>
      )}
      {live && (
        <>
          <View style={styles.bottom} pointerEvents="box-none">
            <View style={styles.library}>
              <LibraryButton onPress={() => void chooseImage()} disabled={library.picking} />
            </View>
            <Pressable
              testID="tectonic-scan-shutter"
              accessibilityRole="button"
              accessibilityLabel={intl.formatMessage({ id: 'scan.camera.shutter' })}
              style={({ pressed }) => [styles.shutter, pressed && pressedStyles.pressed]}
              onPress={() => session.startCapture(frameQuad.get(), 'shutter')}
            />
          </View>
          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <CloseButton onPress={onHome} overCamera />
          </View>
        </>
      )}
    </View>
  )
}
