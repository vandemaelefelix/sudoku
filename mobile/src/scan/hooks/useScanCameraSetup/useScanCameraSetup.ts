import { Platform } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import { CommonResolutions, usePhotoOutput } from 'react-native-vision-camera'
import { useFrameTracking } from '@/scan/hooks/useFrameTracking'
import { useScanCamera } from '@/scan/hooks/useScanCamera'
import type { ViewSize } from '@/utils/geometry.utils'

export type ScanCameraSetup = ReturnType<typeof useScanCameraSetup>

/**
 * What the ScanCamera component shows, and what the scan logic of a screen reads before it renders: the camera with its zoom,
 * the size of the camera view, the photo output and the grid of the frames.
 * detector: finds the grid of one game in a frame. fastIosPhoto: iOS favours a fast shutter over the photo quality.
 */
export function useScanCameraSetup({
  detector,
  fastIosPhoto = false,
}: {
  detector: Parameters<typeof useFrameTracking>[1]
  fastIosPhoto?: boolean
}) {
  const camera = useScanCamera()
  const viewSize = useSharedValue<ViewSize>({ width: 0, height: 0 })
  const fast = camera.device?.supportsSpeedQualityPrioritization === true ? 'speed' : 'balanced'
  const photoOutput = usePhotoOutput({
    targetResolution: CommonResolutions.UHD_16_9,
    // Android always takes 'quality'. 'speed' gave washed-out, noisy photos on a OnePlus 6T, and recognition reads a clean
    // photo better. The Tectonic stills came out overexposed there, so the thin grid lines vanished.
    qualityPrioritization: fastIosPhoto && Platform.OS !== 'android' ? fast : 'quality',
  })
  const tracking = useFrameTracking(viewSize, detector)
  return { camera, viewSize, photoOutput, ...tracking }
}
