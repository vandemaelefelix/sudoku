import { HOME_GAME_KEY } from '@/preferences/constants/homeGame.constants'
import { createMemorySettings } from '@/preferences/memorySettings.testkit'
import { createSettingStore } from '@/preferences/settingStore'
import { HOME_GAME_SETTING, parseHomeGame } from './homeGameSetting.utils'

describe('parseHomeGame', () => {
  it.each([
    [null, 'sudoku'],
    ['sudoku', 'sudoku'],
    ['tectonic', 'tectonic'],
    ['broken', 'sudoku'],
  ])('reads %p as %p', (value, game) => {
    expect(parseHomeGame(value)).toBe(game)
  })
})

it('saves the game as its name under the same key', async () => {
  const settings = createMemorySettings({})
  await createSettingStore(settings, HOME_GAME_SETTING).set('tectonic')
  expect(await settings.get(HOME_GAME_KEY)).toBe('tectonic')
})
