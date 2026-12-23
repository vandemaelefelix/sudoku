import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Text } from 'react-native'
import type { GameType } from '@sudoku/core'
import { BottomSheet } from '@/components/BottomSheet'
import { PanelButton } from '@/components/PanelButton'
import { ConfirmReplaceContext } from '@/hooks/useConfirmReplace'
import { useIntl } from '@/i18n/hooks/useIntl'
import { styles } from './ConfirmReplace.styles'

type Question = { game: GameType; open: boolean }

type Host = {
  question: Question | null
  answer(yes: boolean): void
  closed(): void
  /** Counts a host inside a sheet. Returns the undo. */
  nest(): () => void
  nested: number
}

const HostContext = createContext<Host | null>(null)

/** Asks "Start a new game?" in the bottom sheet, for every useConfirmReplace below it. */
export function ConfirmReplaceProvider({ children }: { children: ReactNode }) {
  const [question, setQuestion] = useState<Question | null>(null)
  const [nested, setNested] = useState(0)
  const pending = useRef<{ resolve(yes: boolean): void; yes: boolean } | null>(null)
  const ask = useCallback(
    (game: GameType) =>
      new Promise<boolean>((resolve) => {
        pending.current?.resolve(false)
        pending.current = { resolve, yes: false }
        setQuestion({ game, open: true })
      }),
    [],
  )
  const answer = useCallback((yes: boolean) => {
    if (pending.current) pending.current.yes = yes
    setQuestion((asked) => asked && { ...asked, open: false })
  }, [])
  // The answer goes out after the sheet is gone, so the new game does not open under a modal that still closes.
  const closed = useCallback(() => {
    const asked = pending.current
    pending.current = null
    setQuestion(null)
    asked?.resolve(asked.yes)
  }, [])
  const nest = useCallback(() => {
    setNested((count) => count + 1)
    return () => setNested((count) => count - 1)
  }, [])
  const host = useMemo(() => ({ question, answer, closed, nest, nested }), [question, answer, closed, nest, nested])
  return (
    <ConfirmReplaceContext value={ask}>
      <HostContext value={host}>
        {children}
        {nested === 0 && <ReplaceQuestion />}
      </HostContext>
    </ConfirmReplaceContext>
  )
}

/**
 * Put it in a sheet that starts a game. iOS shows no second modal beside an open one, so the question must open from
 * inside that sheet.
 */
export function ReplaceQuestionHost() {
  const nest = use(HostContext)?.nest
  useEffect(() => nest?.(), [nest])
  return <ReplaceQuestion />
}

function ReplaceQuestion() {
  const intl = useIntl()
  const host = use(HostContext)
  if (host === null || host.question === null) return null
  const { question, answer, closed } = host
  const game = intl.formatMessage({ id: `game.name.${question.game}` })
  return (
    <BottomSheet
      visible={question.open}
      title={intl.formatMessage({ id: 'game.replace.title' }, { game })}
      testID="replace-question"
      backdropTestID="replace-backdrop"
      onClose={() => answer(false)}
      onClosed={closed}
    >
      <Text style={styles.body}>{intl.formatMessage({ id: 'game.replace.message' }, { game })}</Text>
      <PanelButton
        testID="replace-confirm"
        label={intl.formatMessage({ id: 'game.replace.confirm' })}
        kind="primary"
        onPress={() => answer(true)}
      />
      <PanelButton
        testID="replace-cancel"
        label={intl.formatMessage({ id: 'common.cancel' })}
        kind="text"
        onPress={() => answer(false)}
      />
    </BottomSheet>
  )
}
