import { ZOOM_HINT_SEEN_KEY } from '@/gameKit/constants/boardCamera.constants'
import { kvSettings } from '@/preferences/SettingsRepository'
import { createSettingStore, type SettingDefinition } from '@/preferences/settingStore'

export const ZOOM_HINT_SEEN_SETTING: SettingDefinition<boolean> = {
  key: ZOOM_HINT_SEEN_KEY,
  area: 'gameKit',
  label: 'zoom hint flag',
  parse: (value) => value === 'yes',
  serialize: (seen) => (seen ? 'yes' : 'no'),
}

/** Tracks whether the player has already seen the one-time "Pinch to zoom" hint. */
export const zoomHintStore = createSettingStore(kvSettings, ZOOM_HINT_SEEN_SETTING)
