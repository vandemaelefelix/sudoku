import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Alert, AppState, Pressable, StyleSheet, Text, View } from 'react-native'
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
import { useImageImport } from '@/scan/hooks/useImageImport'
import { deletePickedImage, stillPhoto } from '@/scan/photoFile'
import { createTectonicScanner, TECTONIC_NO_GRID, type TectonicBoardScan } from '@/scanner'
import type { ScanData } from '@/tectonic/utils/correction.utils'
import { offerScan } from '@/tectonic/utils/scanHandoff'
import { pressedStyles } from '@/theme/pressed.styles'
import { devWarn, errorMessage } from '@/utils/log.utils'
import { styles } from './TectonicScanScreen.styles'

type Phase = { kind: 'live' } | { kind: 'reading' } | { kind: 'failed'; reason: string; walls: ScanData | null }

/**
 * The Tectonic camera. The player takes a photo or picks an image, the scanner reads it on the device (SUD-02: no upload, no
 * photo file), and the scan goes to the correction route in memory. A failed read shows its reason and a retry. When the read
 * measured the walls, the player can also fix them by hand.
 */
export function TectonicScanScreen() {
  const router = useRouter()
  const intl = useIntl()
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission()
  const device = useCameraDevice('back')
  const [isActive, setIsActive] = useState(AppState.currentState === 'active')
  const [phase, setPhase] = useState<Phase>({ kind: 'live' })
  const photoOutput = usePhotoOutput({
    targetResolution: CommonResolutions.UHD_16_9,
    qualityPrioritization: device?.supportsSpeedQualityPrioritization === true ? 'speed' : 'balanced',
  })
  const library = useImageImport()
  const busy = useRef(false)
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
    if (canRequestPermission) void requestPermission()
  }, [canRequestPermission, requestPermission])

  const open = useCallback(
    (scan: ScanData) => {
      offerScan(scan)
      // Replace: Back on the correction screen goes home, not into a stale camera.
      router.replace('/tectonic/correct')
    },
    [router],
  )

  const finish = useCallback(
    (result: TectonicBoardScan) => {
      if (result.ok) {
        open(result.board)
        return
      }
      setPhase({ kind: 'failed', reason: result.reason, walls: result.walls })
    },
    [open],
  )

  const read = useCallback(
    async (scan: () => Promise<TectonicBoardScan>) => {
      if (busy.current) return
      busy.current = true
      setPhase({ kind: 'reading' })
      try {
        const result = await scan()
        if (mounted.current) finish(result)
      } catch (error) {
        if (!mounted.current) return
        devWarn('scan', `the Tectonic scan failed: ${errorMessage(error)}`)
        setPhase({ kind: 'failed', reason: errorMessage(error), walls: null })
      } finally {
        busy.current = false
      }
    },
    [finish],
  )

  const takePhoto = useCallback(
    () =>
      void read(async () => {
        const scanner = await createTectonicScanner()
        const photo = await photoOutput.capturePhoto({ enableShutterSound: false }, {})
        try {
          return await scanner.scanPhoto(photo)
        } finally {
          photo.dispose()
        }
      }),
    [read, photoOutput],
  )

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
  }, [library, read, intl])

  const home = useCallback(() => router.dismissTo('/'), [router])

  if (phase.kind === 'failed') {
    const noGrid = phase.reason === TECTONIC_NO_GRID
    return (
      <View testID="tectonic-scan-failure" style={styles.centre}>
        <StatusBar style="auto" />
        <Text style={styles.title}>{intl.formatMessage({ id: 'tectonic.scan.failure.title' })}</Text>
        <Text style={styles.reason}>
          {intl.formatMessage({ id: noGrid ? 'tectonic.scan.failure.noGrid' : 'tectonic.scan.failure.other' })}
        </Text>
        <PanelButton
          testID="tectonic-scan-retry"
          label={intl.formatMessage({ id: 'tectonic.scan.retry' })}
          kind="primary"
          onPress={() => setPhase({ kind: 'live' })}
        />
        {phase.walls !== null && (
          <PanelButton
            testID="tectonic-scan-fix"
            label={intl.formatMessage({ id: 'tectonic.scan.fix' })}
            kind="second"
            onPress={() => open(phase.walls!)}
          />
        )}
        <CloseButton onPress={home} overCamera={false} />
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
        <CloseButton onPress={home} overCamera={false} />
      </>
    )
  }

  const reading = phase.kind === 'reading'
  return (
    <View testID="tectonic-scan-screen" style={StyleSheet.absoluteFill}>
      <StatusBar style="light" />
      {device != null && (
        <Camera
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={isActive && !reading && !library.picking}
          outputs={[photoOutput]}
          orientationSource="interface"
        />
      )}
      <Text testID="tectonic-scan-hint" style={styles.hint}>
        {intl.formatMessage({ id: 'tectonic.scan.hint' })}
      </Text>
      {reading ? (
        <View testID="tectonic-scan-busy" style={styles.centre}>
          <ActivityIndicator />
          <Text style={styles.reason}>{intl.formatMessage({ id: 'tectonic.scan.reading' })}</Text>
        </View>
      ) : (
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
              onPress={takePhoto}
            />
          </View>
          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <CloseButton onPress={home} overCamera />
          </View>
        </>
      )}
    </View>
  )
}
