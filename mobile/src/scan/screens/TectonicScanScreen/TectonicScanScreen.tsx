import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  AppState,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { useAnimatedReaction, useSharedValue } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { scheduleOnRN } from 'react-native-worklets'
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
import {
  BLANK_COLS,
  BLANK_ROWS,
  BUTTON_HEIGHT,
  HELP_HEIGHT,
  READ_TIMEOUT_MS,
} from '@/scan/constants/tectonicRead.constants'
import { EffectCanvas } from '@/scan/effects/components/EffectCanvas'
import { DEFAULT_INDEX } from '@/scan/effects/registry'
import { useFrameTracking } from '@/scan/hooks/useFrameTracking'
import { useImageImport } from '@/scan/hooks/useImageImport'
import { useLiveLattice } from '@/scan/hooks/useLiveLattice'
import { READ_TIMED_OUT_REASON, useTectonicCapture } from '@/scan/hooks/useTectonicCapture'
import { deletePickedImage, stillPhoto } from '@/scan/photoFile'
import { tectonicBoardRect } from '@/scan/utils/tectonicTarget.utils'
import { READ_TIMED_OUT, withTimeout } from '@/scan/utils/readTimeout.utils'
import {
  createTectonicScanner,
  TECTONIC_NO_GRID,
  type TectonicBoardScan,
  tectonicFastOpencv,
  useTectonicGridDetector,
} from '@/scanner'
import { blankScan, type ScanData } from '@/tectonic/utils/correction.utils'
import { offerScan } from '@/tectonic/utils/scanHandoff'
import { pressedStyles } from '@/theme/pressed.styles'
import { contentInset } from '@/theme/content'
import type { ViewSize } from '@/utils/geometry.utils'
import { devLog, devWarn, errorMessage } from '@/utils/log.utils'
import { styles } from './TectonicScanScreen.styles'

type Failure = 'noGrid' | 'timeout' | 'other'
type Failed = { failure: Failure; walls: ScanData | null }
type Phase = { kind: 'live' } | { kind: 'reading' }

function failureOf(result: Extract<TectonicBoardScan, { ok: false }>): Failed {
  if (result.reason === TECTONIC_NO_GRID) return { failure: 'noGrid', walls: result.walls }
  if (result.reason === READ_TIMED_OUT_REASON) return { failure: 'timeout', walls: result.walls }
  return { failure: 'other', walls: result.walls }
}

function logRead(result: TectonicBoardScan, ms?: number) {
  const stages = result.timings.map(([stage, took]) => `${stage} ${took} ms`).join(', ')
  devLog(
    'scan',
    `the Tectonic read ended${ms === undefined ? '' : ` after ${ms} ms`}, ok ${result.ok}, confidence ${result.confidence}, stages: ${stages}, attempts: ${JSON.stringify(result.attempts)}, reason: ${result.ok ? 'none' : result.reason}, warnings: ${JSON.stringify(result.warnings)}`,
  )
}

/**
 * The Tectonic camera. The player takes a photo or picks an image, the scanner reads it on the device (SUD-02: no upload, no
 * photo file), and the scan goes to the correction route in memory. The read always ends: with a scan, with a failure, or with
 * a timeout. A failure shows its reason, a retry and a fix by hand. Fix by hand starts from the measured walls, or from a blank board.
 * A retry mounts a new camera, as the Sudoku retake does: the capture, its lock latch and its transition start new.
 */
export function TectonicScanScreen() {
  const router = useRouter()
  const intl = useIntl()
  const [failed, setFailed] = useState<Failed | null>(null)
  const [attempt, setAttempt] = useState(0)

  const open = useCallback(
    (scan: ScanData) => {
      offerScan(scan)
      // Replace: Back on the correction screen goes home, not into a stale camera.
      router.replace('/tectonic/correct')
    },
    [router],
  )
  const home = useCallback(() => router.dismissTo('/'), [router])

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
          onPress={() => open(failed.walls ?? blankScan(BLANK_ROWS, BLANK_COLS))}
        />
        <CloseButton onPress={home} overCamera={false} />
      </View>
    )
  }
  return <TectonicCamera key={attempt} onOpen={open} onFailed={setFailed} onHome={home} />
}

function TectonicCamera({
  onOpen,
  onFailed,
  onHome,
}: {
  onOpen: (scan: ScanData) => void
  onFailed: (failed: Failed) => void
  onHome: () => void
}) {
  const intl = useIntl()
  const { theme, rt } = useUnistyles()
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission()
  const device = useCameraDevice('back')
  const window = useWindowDimensions()
  const [isActive, setIsActive] = useState(AppState.currentState === 'active')
  const [phase, setPhase] = useState<Phase>({ kind: 'live' })
  const [view, setView] = useState<ViewSize>({ width: window.width, height: window.height })
  const [slow, setSlow] = useState(false)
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
  // The transition ends on the board of the correction screen: below its header and help, above its button.
  const grid = useMemo(
    () =>
      tectonicBoardRect(
        view,
        {
          top: rt.insets.top + theme.size.header + 2 * theme.space.sm + HELP_HEIGHT,
          bottom: rt.insets.bottom + theme.space.lg + BUTTON_HEIGHT + theme.space.sm,
          side: contentInset(theme, rt.screen.width),
        },
        lattice,
      ),
    [view, rt.insets.top, rt.insets.bottom, rt.screen.width, theme, lattice],
  )
  const session = useTectonicCapture({ photoOutput, grid, detection, viewSize })
  const busy = useRef(false)
  // A read that ran out of time keeps running on the scanner runtime. Its late result must change nothing.
  const generation = useRef(0)
  // Back during the read leaves the screen. The result then goes nowhere.
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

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

  const { result, phase: capture, waiting } = session
  useAnimatedReaction(
    () => waiting.value,
    (late, previous) => {
      if (late !== previous) scheduleOnRN(setSlow, late)
    },
  )
  // A failed read ends the capture. An ok read waits for the end of the transition.
  useEffect(() => {
    if (result === null || !mounted.current) return
    if (!result.ok) onFailed(failureOf(result))
  }, [result, onFailed])
  useEffect(() => {
    if (capture === 'review' && result?.ok === true && mounted.current) onOpen(result.board)
  }, [capture, result, onOpen])
  useEffect(() => {
    if (result !== null) logRead(result)
  }, [result])

  // The library read has no photo to show, so it has no transition: the busy state covers the camera.
  const read = useCallback(
    async (scan: () => Promise<TectonicBoardScan>) => {
      if (busy.current) return
      busy.current = true
      const id = ++generation.current
      const started = Date.now()
      setPhase({ kind: 'reading' })
      try {
        const done = await withTimeout(scan(), READ_TIMEOUT_MS)
        logRead(done, Date.now() - started)
        if (!mounted.current || generation.current !== id) return
        if (done.ok) onOpen(done.board)
        else onFailed(failureOf(done))
      } catch (error) {
        if (!mounted.current || generation.current !== id) return
        devWarn('scan', `the Tectonic scan failed after ${Date.now() - started} ms: ${errorMessage(error)}`)
        onFailed({ failure: error === READ_TIMED_OUT ? 'timeout' : 'other', walls: null })
      } finally {
        if (generation.current === id) busy.current = false
      }
    },
    [onOpen, onFailed],
  )

  const { claimImport } = session
  const chooseImage = useCallback(async () => {
    const pick = await library.choose()
    if (pick.kind === 'failed') {
      Alert.alert(
        intl.formatMessage({ id: 'scan.camera.pickFailedTitle' }),
        intl.formatMessage({ id: 'scan.camera.pickFailedMessage' }),
      )
      return
    }
    if (pick.kind !== 'picked') return
    if (!mounted.current || !claimImport()) {
      deletePickedImage(pick.uri)
      return
    }
    await read(async () => {
      const scanner = await createTectonicScanner()
      try {
        const image = await stillPhoto(pick.uri).toImageAsync()
        try {
          return await scanner.scanStill(image)
        } finally {
          image.dispose()
        }
      } finally {
        deletePickedImage(pick.uri)
      }
    })
  }, [library, claimImport, read, intl])

  const reading = phase.kind === 'reading'
  if (reading) {
    return (
      <View testID="tectonic-scan-screen" style={StyleSheet.absoluteFill}>
        <StatusBar style="auto" />
        <View testID="tectonic-scan-busy" style={styles.centre}>
          <ActivityIndicator />
          <Text style={styles.reason}>{intl.formatMessage({ id: 'tectonic.scan.reading' })}</Text>
        </View>
      </View>
    )
  }

  let block: CameraBlock | null = null
  if (!hasPermission) block = canRequestPermission ? 'waiting' : 'denied'
  else if (device == null) block = 'missing'
  if (block !== null) {
    return (
      <>
        <CameraPermission block={block} deniedMessage="tectonic.scan.denied" onChooseImage={() => void chooseImage()} />
        <CloseButton onPress={onHome} overCamera={false} />
      </>
    )
  }

  const live = capture === 'live'
  return (
    <View
      testID="tectonic-scan-screen"
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent }) => {
        viewSize.set(nativeEvent.layout)
        setView({ width: nativeEvent.layout.width, height: nativeEvent.layout.height })
      }}
    >
      <StatusBar style="light" />
      {device != null && (
        <Camera
          style={StyleSheet.absoluteFill}
          device={device}
          // The camera stays on until the photo is an image: a closed camera takes no photo.
          isActive={isActive && !session.photoShown && !library.picking}
          outputs={[frameOutput, photoOutput]}
          orientationSource="interface"
          exposure={Platform.OS === 'android' && device != null ? Math.max(device.minExposureBias, -1.5) : 0}
        />
      )}
      <Text testID="tectonic-scan-hint" style={styles.hint}>
        {intl.formatMessage({ id: 'tectonic.scan.hint' })}
      </Text>
      {capture === 'capturing' && grid.width > 0 && (
        <TransitionCanvas session={session} view={viewSize} side={grid.width} lattice={lattice} />
      )}
      <EffectCanvas
        outline={outline}
        view={viewSize}
        effect={effect}
        frameQuad={frameQuad}
        session={session}
        lattice={lattice}
      />
      {capture === 'capturing' && slow && (
        <View testID="tectonic-scan-busy" pointerEvents="none" style={styles.centre}>
          <ActivityIndicator />
          <Text style={styles.reason}>{intl.formatMessage({ id: 'tectonic.scan.reading' })}</Text>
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
