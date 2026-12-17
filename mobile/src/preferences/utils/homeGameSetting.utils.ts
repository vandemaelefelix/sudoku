import { GAME_TYPES, type GameType } from '@sudoku/core'
import { HOME_GAME_KEY } from '@/preferences/constants/homeGame.constants'
import type { SettingDefinition } from '@/preferences/settingStore'

/** Home shows Sudoku on the first launch and for a value that is not a game. */
export function parseHomeGame(value: string | null): GameType {
  return GAME_TYPES.find((game) => game === value) ?? 'sudoku'
}

export const HOME_GAME_SETTING: SettingDefinition<GameType> = {
  key: HOME_GAME_KEY,
  area: 'home',
  label: 'home game',
  parse: parseHomeGame,
  serialize: (game) => game,
}
