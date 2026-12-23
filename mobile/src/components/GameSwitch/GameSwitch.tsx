import { GAME_TYPES, type GameType } from '@sudoku/core'
import { FeatureGate } from '@/components/FeatureGate'
import { SegmentedControl } from '@/components/SegmentedControl'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useHaptics } from '@/preferences/hooks/useHaptics'

type GameSwitchProps = { testID: string; value: GameType; onChange(game: GameType): void }

/** The Sudoku and Tectonic tabs of a screen. It is not there while the Tectonic flag is off. */
export function GameSwitch({ testID, value, onChange }: GameSwitchProps) {
  const intl = useIntl()
  const haptics = useHaptics()
  return (
    <FeatureGate flag="tectonic">
      <SegmentedControl
        testID={testID}
        kind="tabs"
        options={GAME_TYPES.map((game) => ({ value: game, label: intl.formatMessage({ id: `game.name.${game}` }) }))}
        value={value}
        onChange={(game) => {
          haptics.play('tick')
          onChange(game)
        }}
      />
    </FeatureGate>
  )
}
