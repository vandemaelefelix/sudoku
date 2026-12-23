import { useState } from 'react'
import Animated, { useAnimatedReaction, useAnimatedStyle } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { scheduleOnRN } from 'react-native-worklets'
import { useGridDetector } from '@/scanner'
import { ScanCamera } from '@/scan/components/ScanCamera'
import { TransitionCanvas } from '@/scan/components/TransitionCanvas'
import { useCaptureSession } from '@/scan/hooks/useCaptureSession'
import { useScanCameraSetup } from '@/scan/hooks/useScanCameraSetup'
import { useScanMeasures } from '@/scan/hooks/useScanMeasures'
import { CorrectionScreen, type CorrectionProps } from '@/scan/screens/CorrectionScreen'
import type { CaptureResult, ScanOrigin } from '@/scan/utils/captureResult.utils'
import type { CorrectionLayout } from '@/scan/utils/correction.utils'
import type { FinalGrid } from '@/utils/finalGrid.utils'
import { DARK_BAR_DIM, FLASH_PEAK } from './CameraScreen.constants'
import { styles } from './CameraScreen.styles'

/**
 * The live camera, from lock-on the capture transition, and after it the static correction screen. The capture session holds the
 * state of all three: every layer reads it.
 * layout: the correction screen layout that the transition ends on. onClose: the close button before the capture. The correction
 * screen has its own exits.
 * onRetake: the parent mounts a new CameraScreen, so the capture session, the scene, its lock-on latch and the transition start new.
 * It gets the result that the player leaves, so the parent can delete its photo. next is library when the player chose another
 * image after an import without a grid: the parent then mounts the new screen with pickAtStart.
 * pickAtStart: the photo picker opens when the screen mounts.
 * keepPhoto: the capture saves the upright photo to a file. The parent sets it, so this screen does not know about scan sharing.
 * The ScanCamera shows the camera and its controls. This screen holds the sudoku scan logic. The import needs no camera.
 * onScanAnother: the same new CameraScreen after the player accepted the scan. The parent keeps the photo, because onExit hands
 * the scan to the upload queue when the correction screen unmounts.
 * onExit and onSave get the result of the scan with its final grid. The correction screen of the transition stays mounted
 * and becomes the static screen at the end, so its Skia canvases have drawn before they show. The camera and the transition layers
 * unmount.
 */
export function CameraScreen({
  layout,
  onRetake,
  onScanAnother,
  onPlay,
  onHome,
  onClose,
  onExit,
  onSave,
  pickAtStart = false,
  keepPhoto,
}: {
  layout: CorrectionLayout
  onRetake: (result: CaptureResult | null, next?: ScanOrigin) => void
  onScanAnother: () => void
  onPlay: NonNullable<CorrectionProps['onPlay']>
  onHome: () => void
  onClose: () => void
  onExit: (result: CaptureResult | null, finalGrid: FinalGrid) => void
  onSave?: (result: CaptureResult | null, finalGrid: FinalGrid) => Promise<boolean>
  pickAtStart?: boolean
  keepPhoto: boolean
}) {
  const setup = useScanCameraSetup({ detector: useGridDetector() })
  const { viewSize, photoOutput, detection, outline } = setup
  const session = useCaptureSession({ photoOutput, layout, detection, viewSize, keepPhoto })
  const { phase, origin, result, captureFrame } = session
  useScanMeasures({ detection, outline, phase, origin, result })
  const { theme } = useUnistyles()
  // True once the theme background covers the camera: the bar then takes the theme style, not the light style over the camera.
  const [darkBar, setDarkBar] = useState(false)

  const flashStyle = useAnimatedStyle(() => ({ opacity: FLASH_PEAK * (captureFrame.value?.channels.flash ?? 0) }))

  useAnimatedReaction(
    () => (captureFrame.value?.channels.dim ?? 0) > DARK_BAR_DIM,
    (dark, previous) => {
      if (dark !== previous) scheduleOnRN(setDarkBar, dark)
    },
  )

  return (
    <ScanCamera
      setup={setup}
      session={session}
      testID="camera-screen"
      shutterTestID="shutter"
      onClose={onClose}
      statusBar={darkBar || phase === 'review' ? theme.statusBar : 'light'}
      pickAtStart={pickAtStart}
      fadeControls
      transition={<TransitionCanvas session={session} view={viewSize} side={layout.grid.width} />}
      correction={
        <CorrectionScreen
          session={session}
          layout={layout}
          onRetake={() => onRetake(result)}
          onChooseImage={() => onRetake(result, 'library')}
          onScanAnother={onScanAnother}
          onPlay={onPlay}
          onHome={onHome}
          onExit={(finalGrid) => onExit(result, finalGrid)}
          {...(onSave ? { onSave: (finalGrid: FinalGrid) => onSave(result, finalGrid) } : {})}
        />
      }
      overlay={
        phase === 'capturing' && (
          <Animated.View testID="capture-flash" pointerEvents="none" style={[styles.flash, flashStyle]} />
        )
      }
    />
  )
}
