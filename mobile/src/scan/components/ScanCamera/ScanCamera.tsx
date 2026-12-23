import { StatusBar, type StatusBarStyle } from 'expo-status-bar'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { Alert, AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeOut, ReduceMotion } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { Camera, useCameraPermission } from 'react-native-vision-camera'
import { useIntl } from '@/i18n/hooks/useIntl'
import { type CameraBlock, CameraPermission, type DeniedMessage } from '@/scan/components/CameraPermission'
import { CameraTouchLayer } from '@/scan/components/CameraTouchLayer'
import { CloseButton } from '@/scan/components/CloseButton'
import { LibraryButton } from '@/scan/components/LibraryButton'
import { ZoomBar } from '@/scan/components/ZoomBar'
import type { EffectLattice } from '@/scan/effects/common/lattice'
import { EffectCanvas } from '@/scan/effects/components/EffectCanvas'
import type { CaptureSession } from '@/scan/hooks/useCaptureSession'
import { useImageImport } from '@/scan/hooks/useImageImport'
import type { ScanCameraSetup } from '@/scan/hooks/useScanCameraSetup'
import { pressedStyles } from '@/theme/pressed.styles'
import type { ViewSize } from '@/utils/geometry.utils'
import { easeOut } from '@/utils/motion.utils'
import { styles } from './ScanCamera.styles'

/** The part of a capture session that the camera drives and reads. */
type CameraSession = Pick<
  CaptureSession,
  'phase' | 'origin' | 'photoShown' | 'startImport' | 'startCapture' | 'stepClock' | 'captureFrame'
>

/**
 * The camera of a scan screen, for every game: the permission screens, the preview, the touch surface, the dot overlay, the
 * zoom bar, the shutter, the photo library and the close button. The screen owns the scan logic: its detector (through
 * setup) and its capture session.
 * statusBar: null leaves the status bar to the correction screen. androidExposureBias: absent keeps the default exposure.
 * lattice: the lines the dots gather on, the sudoku grid by default. fadeControls: the controls fade out at the capture.
 * pickAtStart: the photo picker opens when the camera mounts.
 * transition: shows while the capture runs. correction: shows from the capture on. overlay: lies over everything.
 */
export function ScanCamera({
  setup,
  session,
  testID,
  shutterTestID,
  onClose,
  statusBar,
  androidExposureBias,
  hint,
  deniedMessage,
  lattice,
  fadeControls = false,
  pickAtStart = false,
  onViewSize,
  transition,
  correction,
  overlay,
}: {
  setup: ScanCameraSetup
  session: CameraSession
  testID: string
  shutterTestID: string
  onClose: () => void
  statusBar: StatusBarStyle | null
  androidExposureBias?: number
  hint?: { testID: string; text: string }
  deniedMessage?: DeniedMessage
  lattice?: EffectLattice
  fadeControls?: boolean
  pickAtStart?: boolean
  onViewSize?: (size: ViewSize) => void
  transition?: ReactNode
  correction?: ReactNode
  overlay?: ReactNode
}) {
  const { camera, viewSize, photoOutput, frameOutput, outline, frameQuad } = setup
  const { device, cameraRef } = camera
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission()
  const [isActive, setIsActive] = useState(AppState.currentState === 'active')
  const { picking, choose } = useImageImport()
  const intl = useIntl()
  const { theme } = useUnistyles()

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => setIsActive(next === 'active'))
    return () => subscription.remove()
  }, [])

  useEffect(() => {
    if (canRequestPermission) void requestPermission()
  }, [canRequestPermission, requestPermission])

  const { phase, origin, photoShown, startImport } = session
  const chooseImage = useCallback(async () => {
    const pick = await choose()
    if (pick.kind === 'picked') startImport(pick.uri)
    // The alert when the photo picker gives no image, for example an iCloud photo without the network.
    else if (pick.kind === 'failed') {
      Alert.alert(
        intl.formatMessage({ id: 'scan.camera.pickFailedTitle' }),
        intl.formatMessage({ id: 'scan.camera.pickFailedMessage' }),
      )
    }
  }, [choose, startImport, intl])

  const pickedAtStart = useRef(false)
  useEffect(() => {
    if (!pickAtStart || pickedAtStart.current) return
    pickedAtStart.current = true
    void chooseImage()
  }, [pickAtStart, chooseImage])

  const live = phase === 'live'
  const review = phase === 'review'
  // The camera stays on until the photo is an image: a closed camera takes no photo. The picker covers it, and an import has
  // no use for it.
  const cameraOn = isActive && !photoShown && !picking && origin === 'camera'
  let block: CameraBlock | null = null
  if (!hasPermission) block = canRequestPermission ? 'waiting' : 'denied'
  else if (device == null) block = 'missing'
  // An import needs no camera, so a player without the permission still sees the transition.
  if (block !== null && live) {
    return (
      <>
        <CameraPermission
          block={block}
          onChooseImage={() => void chooseImage()}
          {...(deniedMessage === undefined ? {} : { deniedMessage })}
        />
        <CloseButton onPress={onClose} overCamera={false} />
      </>
    )
  }

  const exit = fadeControls
    ? { exiting: FadeOut.duration(theme.motion.short).easing(easeOut).reduceMotion(ReduceMotion.Never) }
    : {}
  return (
    <View
      testID={testID}
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent }) => {
        const size = { width: nativeEvent.layout.width, height: nativeEvent.layout.height }
        viewSize.set(size)
        onViewSize?.(size)
      }}
    >
      {statusBar !== null && <StatusBar style={statusBar} />}
      {/* When the photo draws, the camera stops. The photo covers the last preview frame. */}
      {!review && device != null && block === null && (
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          onStarted={camera.onStarted}
          {...(camera.initialZoom === undefined ? {} : { zoom: camera.initialZoom })}
          isActive={cameraOn}
          outputs={[frameOutput, photoOutput]}
          orientationSource="interface"
          {...(androidExposureBias === undefined
            ? {}
            : { exposure: Platform.OS === 'android' ? Math.max(device.minExposureBias, androidExposureBias) : 0 })}
        />
      )}
      {live && block === null && <CameraTouchLayer gesture={camera.gesture} focus={camera.focus} />}
      {live && hint !== undefined && (
        <Text testID={hint.testID} style={styles.hint}>
          {hint.text}
        </Text>
      )}
      {phase === 'capturing' && transition}
      {!review && (
        <EffectCanvas
          outline={outline}
          view={viewSize}
          frameQuad={frameQuad}
          session={session}
          zoomChanges={camera.zoomChanges}
          {...(lattice === undefined ? {} : { lattice })}
        />
      )}
      {!live && correction}
      {live && (
        <>
          <Animated.View {...exit} style={styles.bottom} pointerEvents="box-none">
            <View style={styles.library}>
              <LibraryButton onPress={() => void chooseImage()} disabled={picking} />
            </View>
            <Pressable
              testID={shutterTestID}
              accessibilityRole="button"
              accessibilityLabel={intl.formatMessage({ id: 'scan.camera.shutter' })}
              style={({ pressed }) => [styles.shutter, pressed && pressedStyles.pressed]}
              onPress={() => session.startCapture(frameQuad.get(), 'shutter')}
            />
          </Animated.View>
          <Animated.View {...exit} style={StyleSheet.absoluteFill} pointerEvents="box-none">
            {block === null && (
              <ZoomBar
                presets={camera.presets}
                zoom={camera.zoom}
                target={camera.target}
                multiplier={camera.multiplier}
                onSelect={camera.selectPreset}
              />
            )}
            <CloseButton onPress={onClose} overCamera />
          </Animated.View>
        </>
      )}
      {overlay}
    </View>
  )
}
