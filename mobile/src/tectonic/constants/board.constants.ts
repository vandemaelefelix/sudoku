import type { BoardLook } from '@/gameKit/utils/cellView.utils'
import { ASSIST_SHADE_OPACITY } from './assists.constants'

/** The look of the Tectonic board: the shade lets the region tint show through. */
export const TECTONIC_LOOK: BoardLook = { shadeOpacity: ASSIST_SHADE_OPACITY, ring: { inset: 2 }, strongTarget: true }

/** The look of a Tectonic board that only shows, such as the settings preview: no taps, and the fills cross-fade (ADR-031). */
export const TECTONIC_DISPLAY_LOOK: BoardLook = { ...TECTONIC_LOOK, display: true }
