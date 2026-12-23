import { LEVELS, type Level } from '@sudoku/core'
import {
  CUSTOM_DEFAULT_COLS,
  CUSTOM_DEFAULT_LEVEL,
  CUSTOM_DEFAULT_MAX_REGION_SIZE,
  CUSTOM_DEFAULT_ROWS,
  CUSTOM_REGION_MAX,
  CUSTOM_REGION_MIN,
  CUSTOM_SIDE_MAX,
  CUSTOM_SIDE_MIN,
} from '@/home/constants/customTectonic.constants'
import type { SettingDefinition } from '@/preferences/settingStore'

/** The last started Custom Tectonic settings. `level` is the asked level, not the real one (ADR-036). */
export type CustomTectonicSettings = {
  readonly rows: number
  readonly cols: number
  readonly maxRegionSize: number
  readonly level: Level
}

export const CUSTOM_TECTONIC_DEFAULT: CustomTectonicSettings = {
  rows: CUSTOM_DEFAULT_ROWS,
  cols: CUSTOM_DEFAULT_COLS,
  maxRegionSize: CUSTOM_DEFAULT_MAX_REGION_SIZE,
  level: CUSTOM_DEFAULT_LEVEL,
}

function inRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

export const CUSTOM_TECTONIC_SETTING: SettingDefinition<CustomTectonicSettings> = {
  key: 'tectonic.custom',
  area: 'home',
  label: 'custom Tectonic settings',
  parse(value) {
    if (value === null) return CUSTOM_TECTONIC_DEFAULT
    let parsed: unknown
    try {
      parsed = JSON.parse(value)
    } catch {
      return CUSTOM_TECTONIC_DEFAULT
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return CUSTOM_TECTONIC_DEFAULT
    const record = parsed as Record<string, unknown>
    const { rows, cols, maxRegionSize, level } = record
    if (!inRange(rows, CUSTOM_SIDE_MIN, CUSTOM_SIDE_MAX)) return CUSTOM_TECTONIC_DEFAULT
    if (!inRange(cols, CUSTOM_SIDE_MIN, CUSTOM_SIDE_MAX)) return CUSTOM_TECTONIC_DEFAULT
    if (!inRange(maxRegionSize, CUSTOM_REGION_MIN, CUSTOM_REGION_MAX)) return CUSTOM_TECTONIC_DEFAULT
    if (typeof level !== 'string' || !(LEVELS as readonly string[]).includes(level)) return CUSTOM_TECTONIC_DEFAULT
    return { rows, cols, maxRegionSize, level: level as Level }
  },
  serialize: (value) => JSON.stringify(value),
}
