import { useCallback } from 'react'
import { Alert } from 'react-native'
import type { GameType } from '@sudoku/core'
import { useIntl } from '@/i18n/hooks/useIntl'

/** The question before a new game ends the game in progress. It names the game type. The promise gives true for New game. */
export function useConfirmReplace(): (game: GameType) => Promise<boolean> {
  const intl = useIntl()
  return useCallback(
    (game) =>
      new Promise<boolean>((resolve) => {
        const name = intl.formatMessage({ id: `game.name.${game}` })
        Alert.alert(
          intl.formatMessage({ id: 'game.replace.title' }, { game: name }),
          intl.formatMessage({ id: 'game.replace.message' }, { game: name }),
          [
            { text: intl.formatMessage({ id: 'common.cancel' }), style: 'cancel', onPress: () => resolve(false) },
            {
              text: intl.formatMessage({ id: 'game.replace.confirm' }),
              style: 'destructive',
              onPress: () => resolve(true),
            },
          ],
        )
      }),
    [intl],
  )
}
