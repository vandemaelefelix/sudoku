import type { TectonicAssistName, TectonicAssists } from '@/tectonic/constants/assists.constants'
import { TECTONIC_ASSISTS_SETTING } from '@/tectonic/utils/assists.utils'
import { useSettingValue } from '@/preferences/hooks/useSettingValue'
import { kvSettings } from '@/preferences/SettingsRepository'
import { createSettingStore } from '@/preferences/settingStore'

// One store for the app: the Settings screen and the game grid must read the same assists.
const assistsStore = createSettingStore(kvSettings, TECTONIC_ASSISTS_SETTING)

function setAssist(name: TectonicAssistName, on: boolean): void {
  assistsStore.trySet({ ...assistsStore.get(), [name]: on })
}

/** The saved Tectonic assists. A change reaches every reader at once. setAssist keeps its identity. */
export function useTectonicAssists(): {
  assists: TectonicAssists
  setAssist(name: TectonicAssistName, on: boolean): void
} {
  const assists = useSettingValue(assistsStore)
  return { assists, setAssist }
}
