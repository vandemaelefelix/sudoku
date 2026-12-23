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
/** Points around the minimap where a tap still counts as a tap behind it: its margin and half a finger. */
export const MINIMAP_REACH_PT = 24

/** Time in milliseconds without camera movement before the Fit icon and the minimap fade out. */
export const CONTROLS_FADE_DELAY_MS = 1500

/** One bit per thing that a finger can hold, so the controls know whether any touch is still down. */
export const TOUCH_TAP = 1
export const TOUCH_PINCH = 2
export const TOUCH_PAN = 4

/** Duration in milliseconds of that fade. */
export const CONTROLS_FADE_MS = 200

/** How far in points a board that overflows the viewport pans past its frame. */
export const BOARD_PAN_SLACK_PT = 20

/** How much of a drag past a limit the board follows at first. It follows less the further the finger goes. */
export const PAN_ELASTIC_FACTOR = 0.4
/** Points: a drag never stretches the board further past a limit than this. */
export const PAN_STRETCH_MAX_PT = 24
/** Points: the most that a fling goes past a limit before it comes back. */
export const PAN_BOUNCE_MAX_PT = 8
/** The spring that ends a fling at a limit, in rad/s. It is critically damped, so it goes past the limit once at most. */
export const PAN_SPRING_RATE = 16
/** Seconds: a fling travels about its speed times this before it rests. */
export const PAN_GLIDE_S = 0.5

/** Duration in milliseconds of the return from past the pan limit. */
export const PAN_RETURN_MS = 260

/** Width in points of the fade on a side of the viewport that has hidden board. */
export const EDGE_FADE_PT = 24

/** The intensity of the blur over a hidden part of the board, from 1 to 100. */
export const BLUR_INTENSITY = 30
/** The opacity of the page colour over that blur. */
export const BLUR_WASH_OPACITY = 0.45

/** Duration in milliseconds of animated camera moves when Reduce Motion is off. */
export const CAMERA_ANIM_MS = 350

/** Margin in cell widths around the selected cell for auto-pan. */
export const AUTO_PAN_MARGIN_CELLS = 1

/** Margin in cell widths around a region bounding box for Focus region. */
export const FOCUS_REGION_MARGIN_CELLS = 1

/** Settings key for the one-time "Pinch to zoom" hint flag. */
export const ZOOM_HINT_SEEN_KEY = 'board.zoomHintSeen'

/** The longest that the mark of a tap stays when no new selection replaces it. */
export const PRESS_HOLD_MS = 1000
