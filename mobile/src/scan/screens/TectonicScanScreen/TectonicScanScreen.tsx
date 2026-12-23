import { useRouter } from 'expo-router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import { PanelButton } from '@/components/PanelButton'
import { ThemeStatusBar } from '@/components/ThemeStatusBar'
import { useBoardSpaceLayout } from '@/gameKit/hooks/useBoardSpaceLayout'
import { useIntl } from '@/i18n/hooks/useIntl'
import { CloseButton } from '@/scan/components/CloseButton'
import { ScanCamera } from '@/scan/components/ScanCamera'
import { TransitionCanvas } from '@/scan/components/TransitionCanvas'
import { BLANK_COLS, BLANK_ROWS } from '@/scan/constants/tectonicRead.constants'
import { useLiveLattice } from '@/scan/hooks/useLiveLattice'
import { useScanCameraSetup } from '@/scan/hooks/useScanCameraSetup'
import { READ_TIMED_OUT_REASON, useTectonicCapture } from '@/scan/hooks/useTectonicCapture'
import { tectonicBoardRect } from '@/scan/utils/tectonicTarget.utils'
import { TECTONIC_DIGIT_DELAY } from '@/scan/constants/transition.constants'
import { digitAlpha, SCAN_CURVES, shiftOf, tintAt, wallsAt } from '@/scan/utils/transition.utils'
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
import type { ViewSize } from '@/utils/geometry.utils'
import { devLog, devWarn, errorMessage } from '@/utils/log.utils'
import { ANDROID_EXPOSURE_BIAS } from './TectonicScanScreen.constants'
import { styles } from './TectonicScanScreen.styles'

type Failure = 'noGrid' | 'timeout' | 'other'
type Failed = { failure: Failure; walls: ScanData | null }
type OnDone = Parameters<typeof CorrectionScreen>[0]['onDone']
type DevInfo = Parameters<typeof CorrectionScreen>[0]['dev']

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
  const scanAnother = useCallback(() => {
    setManual(null)
    setFailed(null)
    setAttempt((count) => count + 1)
  }, [])
  const play = useScanPlay()

  if (manual !== null) {
    return (
      <CorrectionScreen scan={manual} onBack={scanAnother} onDone={play} onScanAnother={scanAnother} onHome={home} />
    )
  }
  if (failed !== null) {
    const reasonId = {
      noGrid: 'tectonic.scan.failure.noGrid',
      timeout: 'tectonic.scan.failure.timeout',
      other: 'tectonic.scan.failure.other',
    } as const
    return (
      <View testID="tectonic-scan-failure" style={styles.centre}>
        <ThemeStatusBar />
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
  return <TectonicCamera key={attempt} onDone={play} onFailed={setFailed} onScanAnother={scanAnother} onHome={home} />
}

function TectonicCamera({
  onDone,
  onFailed,
  onScanAnother,
  onHome,
}: {
  onDone: OnDone
  onFailed: (failed: Failed) => void
  onScanAnother: () => void
  onHome: () => void
}) {
  const intl = useIntl()
  const { theme } = useUnistyles()
  const window = useWindowDimensions()
  const [view, setView] = useState<ViewSize>({ width: window.width, height: window.height })
  const [boardReady, setBoardReady] = useState(false)
  const setup = useScanCameraSetup({ detector: useTectonicGridDetector(tectonicFastOpencv), fastIosPhoto: true })
  const { viewSize, photoOutput, detection } = setup
  const lattice = useLiveLattice(detection)
  // The transition ends on the board of the correction screen. Both read the same layout, so the last frame is the screen.
  const layout = useBoardSpaceLayout()
  const grid = useMemo(
    () => tectonicBoardRect(view, layout.grid, lattice, theme.shape.gridLine.outer),
    [view, layout.grid, lattice, theme.shape.gridLine.outer],
  )
  const session = useTectonicCapture({ photoOutput, grid, detection, viewSize, boardReady })
  const onBoardReady = useCallback(() => setBoardReady(true), [])

  useEffect(() => {
    // Loads the model while the player aims, so the read does not wait for it.
    createTectonicScanner().catch((error: unknown) =>
      devWarn('scan', `the Tectonic model did not load: ${errorMessage(error)}`),
    )
  }, [])
  const { result, phase: capture, clock, resultsAt, crossFade } = session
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
          },
    [capture, clock, resultsAt, crossFade],
  )

  // The paper image rides along with the board. It stays in memory and goes away with this screen (SUD-02).
  const scanData = useMemo<ScanData | null>(
    () => (result?.ok === true ? { ...result.board, paper: result.paper } : null),
    [result],
  )
  const devInfo = useMemo<DevInfo>(
    () =>
      result?.ok === true
        ? {
            confidence: result.confidence,
            attempts: result.attempts.map((attempt) => JSON.stringify(attempt)),
            timings: result.timings.map(([stage, took]) => `${stage} ${took} ms`),
            warnings: result.warnings,
          }
        : undefined,
    [result],
  )
  const live = capture === 'live'
  return (
    <ScanCamera
      setup={setup}
      session={session}
      testID="tectonic-scan-screen"
      shutterTestID="tectonic-scan-shutter"
      onClose={onHome}
      statusBar={live ? 'light' : null}
      androidExposureBias={ANDROID_EXPOSURE_BIAS}
      hint={{ testID: 'tectonic-scan-hint', text: intl.formatMessage({ id: 'tectonic.scan.hint' }) }}
      deniedMessage="tectonic.scan.denied"
      lattice={lattice}
      onViewSize={setView}
      transition={
        grid.width > 0 && (
          <TransitionCanvas
            session={session}
            view={viewSize}
            side={grid.width}
            gridHeight={grid.height}
            lattice={lattice}
          />
        )
      }
      correction={
        <View testID="tectonic-scan-correction" style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {scanData !== null ? (
            <CorrectionScreen
              scan={scanData}
              reveal={reveal}
              dev={devInfo}
              onBoardReady={onBoardReady}
              onBack={onScanAnother}
              onDone={onDone}
              onScanAnother={onScanAnother}
              onHome={onHome}
            />
          ) : (
            reveal !== undefined && <CorrectionShell reveal={reveal} onBack={onScanAnother} />
          )}
        </View>
      }
    />
  )
}
