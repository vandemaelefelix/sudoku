import type { GameType } from '@sudoku/core'
import { kvSettings } from '@/preferences/SettingsRepository'
import { useSettingValue } from '@/preferences/hooks/useSettingValue'
import { createSettingStore } from '@/preferences/settingStore'
import { HOME_GAME_SETTING } from '@/preferences/utils/homeGameSetting.utils'

const homeGameStore = createSettingStore(kvSettings, HOME_GAME_SETTING)

function setGame(game: GameType): void {
  homeGameStore.trySet(game)
}

/** The game that home shows, and the way to change it. setGame keeps its identity. */
export function useHomeGame(): { game: GameType; setGame(game: GameType): void } {
  return { game: useSettingValue(homeGameStore), setGame }
}
