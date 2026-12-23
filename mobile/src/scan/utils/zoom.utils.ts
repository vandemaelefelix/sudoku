import { PRESET_TOLERANCE, ZOOM_EPSILON } from '@/scan/constants/zoom.constants'

// Raw: the zoom factor of the camera controller. Display: the factor that the player reads, where 1 is the main lens.
// display = raw x multiplier. On a multi-lens iPhone, raw 1 is the ultra-wide lens, so the multiplier is below 1.

export type ZoomRange = { min: number; max: number }
export type ZoomPreset = { raw: number; display: number }

/** For iOS before 18 and for a build without the zoom module. switchFactors: the raw factors at which the lens changes. */
export function fallbackMultiplier(hasUltraWide: boolean, switchFactors: readonly number[]): number {
  const wide = switchFactors[0]
  return hasUltraWide && wide !== undefined && wide > 0 ? 1 / wide : 1
}

export function clampZoom(raw: number, range: ZoomRange): number {
  return Math.min(range.max, Math.max(range.min, raw))
}

/**
 * An easing for a zoom that grows by the same factor in each time step, as the iOS ramp does.
 * ratio: end zoom / start zoom. Use it with a linear interpolation from the start to the end.
 */
export function rampEasing(ratio: number) {
  return (progress: number) => {
    'worklet'
    return ratio === 1 ? progress : (ratio ** progress - 1) / (ratio - 1)
  }
}

/**
 * The preset stops, sorted. Empty when fewer than two remain.
 * stops: the raw factors of the lens switches and the native sensor crops of this phone.
 * The rule adds 1x, the widest zoom below 1x and 2x, so a phone that reports no stop still has them.
 */
export function zoomPresets(range: ZoomRange, multiplier: number, stops: readonly number[]): ZoomPreset[] {
  const widest = range.min * multiplier < 1 - ZOOM_EPSILON ? [range.min] : []
  const kept: number[] = []
  // The order decides which of two near factors stays: exact 1x first, then the stops of the phone, then the added 2x.
  for (const raw of [1 / multiplier, ...widest, ...stops, 2 / multiplier]) {
    if (!(raw >= range.min - ZOOM_EPSILON && raw <= range.max + ZOOM_EPSILON)) continue
    const near = kept.some((other) => Math.abs(raw - other) <= Math.min(raw, other) * PRESET_TOLERANCE)
    if (!near) kept.push(clampZoom(raw, range))
  }
  if (kept.length < 2) return []
  return [...kept].sort((a, b) => a - b).map((raw) => ({ raw, display: raw * multiplier }))
}

/** The preset to highlight: the last one that the zoom has reached, or the first one below all. */
export function activePresetIndex(presets: readonly ZoomPreset[], raw: number): number {
  'worklet'
  return Math.max(0, presets.filter((preset) => preset.raw <= raw + ZOOM_EPSILON).length - 1)
}
