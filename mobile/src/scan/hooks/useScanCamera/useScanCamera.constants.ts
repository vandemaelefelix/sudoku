import type { DeviceFilter } from 'react-native-vision-camera'

// The default iOS back camera has only the wide lens. Android takes no filter: CameraX reports every physical lens as
// `unknown`, so a filter ranks the logical camera below a single auxiliary camera.
export const IOS_LENSES: DeviceFilter = { physicalDevices: ['ultra-wide-angle', 'wide-angle', 'telephoto'] }

// The rate of CameraRef.startZoomAnimation. iOS reads doublings per second. Android reads the duration in milliseconds.
export const ZOOM_RATE_IOS = 8
export const ZOOM_DURATION_ANDROID_MS = 200

/** How long the focus ring stays. */
export const FOCUS_RING_MS = 1000
