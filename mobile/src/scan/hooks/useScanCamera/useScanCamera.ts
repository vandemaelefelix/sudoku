import { useCallback, useRef } from 'react'
import { Platform } from 'react-native'
import { type CameraRef, useCameraDevice } from 'react-native-vision-camera'
import { devLog } from '@/utils/log.utils'
import { IOS_LENSES } from './useScanCamera.constants'

/** The back camera of a scan screen, with all its lenses. Give cameraRef and onStarted to the Camera. */
export function useScanCamera() {
  const device = useCameraDevice('back', Platform.OS === 'ios' ? IOS_LENSES : undefined)
  const cameraRef = useRef<CameraRef>(null)

  const onStarted = useCallback(() => {
    const controller = cameraRef.current?.controller
    if (device == null || controller == null) return
    devLog(
      'camera',
      JSON.stringify({
        id: device.id,
        type: device.type,
        lenses: device.physicalDevices?.map((lens) => lens.type),
        minZoom: device.minZoom,
        maxZoom: device.maxZoom,
        zoomLensSwitchFactors: device.zoomLensSwitchFactors,
        zoom: controller.zoom,
        controllerMinZoom: controller.minZoom,
        controllerMaxZoom: controller.maxZoom,
        displayableZoomFactor: controller.displayableZoomFactor,
      }),
    )
  }, [device])

  return { device, cameraRef, onStarted }
}
