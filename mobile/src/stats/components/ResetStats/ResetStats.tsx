import { Alert } from 'react-native'
import { CardRow } from '@/components/CardRow'
import { FramedCard } from '@/components/FramedCard'
import { SectionHeading } from '@/components/SectionHeading'
import { useIntl } from '@/i18n/hooks/useIntl'
import type { ClearScope } from '@/storage'
import { useGameStorage } from '@/storage/hooks/useGameStorage'
import { useOwner } from '@/storage/hooks/useOwner'
import { devWarn, errorMessage } from '@/utils/log.utils'

type ResetStatsProps = { onReset(): void }

const SCOPES = [
  { scope: 'sudoku', testID: 'reset-stats-sudoku', label: 'stats.reset.sudoku', question: 'stats.reset.confirmSudoku' },
  {
    scope: 'tectonic',
    testID: 'reset-stats-tectonic',
    label: 'stats.reset.tectonic',
    question: 'stats.reset.confirmTectonic',
  },
  { scope: 'all', testID: 'reset-stats-all', label: 'stats.reset.all', question: 'stats.reset.confirmAll' },
] as const

/** Deletes the history of one game or of all games of the owner, after a question. Only the development variant shows it. */
export function ResetStats({ onReset }: ResetStatsProps) {
  const { history } = useGameStorage()
  const owner = useOwner()
  const intl = useIntl()

  const reset = (scope: ClearScope) => {
    history
      .clear(owner, scope)
      .then(onReset)
      .catch((error: unknown) => devWarn('storage', `The stats do not reset: ${errorMessage(error)}`))
  }

  const ask = (scope: ClearScope, question: (typeof SCOPES)[number]['question']) =>
    Alert.alert(intl.formatMessage({ id: 'stats.reset.confirmTitle' }), intl.formatMessage({ id: question }), [
      { text: intl.formatMessage({ id: 'common.cancel' }), style: 'cancel' },
      { text: intl.formatMessage({ id: 'stats.reset.confirm' }), style: 'destructive', onPress: () => reset(scope) },
    ])

  return (
    <SectionHeading
      title={intl.formatMessage({ id: 'stats.reset.title' })}
      hint={intl.formatMessage({ id: 'stats.reset.note' })}
    >
      <FramedCard>
        {SCOPES.map(({ scope, testID, label, question }) => (
          <CardRow
            key={scope}
            testID={testID}
            tone="danger"
            label={intl.formatMessage({ id: label })}
            onPress={() => ask(scope, question)}
          />
        ))}
      </FramedCard>
    </SectionHeading>
  )
}
