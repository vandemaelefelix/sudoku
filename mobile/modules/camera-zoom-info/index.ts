import { requireOptionalNativeModule } from 'expo'

/**
 * The zoom facts of one camera. stops: the raw zoom factors of the lens switches and the native sensor crops.
 * displayMultiplier: display = raw x multiplier. Absent before iOS 18.
 * details: the facts behind the stops, for the development log.
 */
export type CameraZoomInfo = {
  stops: number[]
  displayMultiplier?: number
  minZoom: number
  maxZoom: number
  details: string
}

type NativeCameraZoomInfo = { getZoomInfo: (deviceId: string) => Promise<CameraZoomInfo | null> }

// Optional: a build from before this module, and Jest, have no native side.
const native = requireOptionalNativeModule<NativeCameraZoomInfo>('CameraZoomInfo')

/** Null without the native module, and for a camera that the system cannot describe. Call it after the session starts. */
export async function getCameraZoomInfo(deviceId: string): Promise<CameraZoomInfo | null> {
  return native == null ? null : native.getZoomInfo(deviceId)
}
