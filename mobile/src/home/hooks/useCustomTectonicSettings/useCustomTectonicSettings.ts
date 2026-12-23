import { kvSettings } from '@/preferences/SettingsRepository'
import { useSettingValue } from '@/preferences/hooks/useSettingValue'
import { createSettingStore } from '@/preferences/settingStore'
import { CUSTOM_TECTONIC_SETTING, type CustomTectonicSettings } from '@/home/utils/customTectonicSetting.utils'

const customTectonicStore = createSettingStore(kvSettings, CUSTOM_TECTONIC_SETTING)

function setSettings(settings: CustomTectonicSettings): void {
  customTectonicStore.trySet(settings)
}

/** Remembers the last started Custom Tectonic settings on this device. Not synced (ADR-036). */
export function useCustomTectonicSettings(): {
  settings: CustomTectonicSettings
  setSettings(settings: CustomTectonicSettings): void
} {
  const settings = useSettingValue(customTectonicStore)
  return { settings, setSettings }
}
