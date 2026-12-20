import type { GameType } from '@sudoku/core'
import { useFeatureFlag } from '@/hooks/useFeatureFlag'
import { kvSettings } from '@/preferences/SettingsRepository'
import { useSettingValue } from '@/preferences/hooks/useSettingValue'
import { createSettingStore } from '@/preferences/settingStore'
import { HOME_GAME_SETTING } from '@/preferences/utils/homeGameSetting.utils'

const homeGameStore = createSettingStore(kvSettings, HOME_GAME_SETTING)

function setGame(game: GameType): void {
  homeGameStore.trySet(game)
}

/**
 * The game that home shows, and the way to change it. setGame keeps its identity. A saved Tectonic choice shows as
 * Sudoku while the flag is off. The saved value stays, so the choice returns with the flag.
 */
export function useHomeGame(): { game: GameType; setGame(game: GameType): void } {
  const saved = useSettingValue(homeGameStore)
  const tectonic = useFeatureFlag('tectonic')
  return { game: saved === 'tectonic' && !tectonic ? 'sudoku' : saved, setGame }
}
