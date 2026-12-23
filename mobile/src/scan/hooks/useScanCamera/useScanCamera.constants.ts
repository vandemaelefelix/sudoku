import type { DeviceFilter } from 'react-native-vision-camera'

// The default iOS back camera has only the wide lens. Android takes no filter: CameraX reports every physical lens as
// `unknown`, so a filter ranks the logical camera below a single auxiliary camera.
export const IOS_LENSES: DeviceFilter = { physicalDevices: ['ultra-wide-angle', 'wide-angle', 'telephoto'] }
