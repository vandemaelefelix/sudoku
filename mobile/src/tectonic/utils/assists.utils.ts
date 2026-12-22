import {
  DEFAULT_TECTONIC_ASSISTS,
  TECTONIC_ASSISTS_KEY,
  type TectonicAssistName,
  type TectonicAssists,
} from '@/tectonic/constants/assists.constants'
import type { SettingDefinition } from '@/preferences/settingStore'

/** A missing or broken assist is on: an assist added in a later version starts on. */
export function parseTectonicAssists(value: string | null): TectonicAssists {
  if (value === null) return DEFAULT_TECTONIC_ASSISTS
  let saved: unknown
  try {
    saved = JSON.parse(value)
  } catch {
    return DEFAULT_TECTONIC_ASSISTS
  }
  if (typeof saved !== 'object' || saved === null) return DEFAULT_TECTONIC_ASSISTS
  const record = saved as Record<string, unknown>
  const pick = (name: TectonicAssistName): boolean => {
    const on = record[name]
    return typeof on === 'boolean' ? on : DEFAULT_TECTONIC_ASSISTS[name]
  }
  return { region: pick('region'), neighbours: pick('neighbours'), sameNumbers: pick('sameNumbers') }
}

export const TECTONIC_ASSISTS_SETTING: SettingDefinition<TectonicAssists> = {
  key: TECTONIC_ASSISTS_KEY,
  area: 'tectonic-assists',
  label: 'Tectonic assists',
  parse: parseTectonicAssists,
  serialize: JSON.stringify,
}
