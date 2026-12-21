/** Zoom turns on only when the fit cell size in points is strictly below this threshold. */
export const ZOOM_ENABLE_CELL_PT = 32

/** Target cell size in points for comfort zoom (double-tap from fit). */
export const ZOOM_COMFORT_CELL_PT = 44

/** Target cell size in points for maximum zoom. */
export const ZOOM_MAX_CELL_PT = 56

/** Hard upper bound on camera scale, even for very small fit cells. */
export const ZOOM_MAX_SCALE_CAP = 4

/** Minimum scale delta for pinch end: scales below this snap back to fit (scale 1). */
export const ZOOM_SNAP_FIT_THRESHOLD = 1.1

/** Scale above which the board counts as zoomed for one-finger panning and Fit button state. */
export const ZOOM_ACTIVE_THRESHOLD = 1.01

/** Minimum drag distance in points before a one-finger pan claims the touch from cell taps. */
export const ZOOM_PAN_MIN_DISTANCE_PT = 8

/** Scale above which the minimap becomes visible. */
export const MINIMAP_SHOW_SCALE = 1.15

/** Longest side of the minimap in points. */
export const MINIMAP_SIZE_PT = 64

/** Time in milliseconds without camera movement before the Fit icon and the minimap fade out. */
export const CONTROLS_FADE_DELAY_MS = 1500

/** One bit per thing that a finger can hold, so the controls know whether any touch is still down. */
export const TOUCH_TAP = 1
export const TOUCH_PINCH = 2
export const TOUCH_PAN = 4
export const TOUCH_MINIMAP = 8

/** Duration in milliseconds of that fade. */
export const CONTROLS_FADE_MS = 200

/** How far in points a board that overflows the viewport pans past its frame. */
export const BOARD_PAN_SLACK_PT = 20

/** Width in points of the fade on a side of the viewport that has hidden board. */
export const EDGE_FADE_PT = 24

/** Duration in milliseconds of animated camera moves when Reduce Motion is off. */
export const CAMERA_ANIM_MS = 350

/** Margin in cell widths around the selected cell for auto-pan. */
export const AUTO_PAN_MARGIN_CELLS = 1

/** Margin in cell widths around a region bounding box for Focus region. */
export const FOCUS_REGION_MARGIN_CELLS = 1

/** Settings key for the one-time "Pinch to zoom" hint flag. */
export const ZOOM_HINT_SEEN_KEY = 'board.zoomHintSeen'
