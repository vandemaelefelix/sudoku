import { Text, View } from 'react-native'
import type { Level, TectonicSession } from '@sudoku/core'
import { ThemeStatusBar } from '@/components/ThemeStatusBar'
import { LEVEL_LABELS } from '@/constants/level.constants'
import { useIntl } from '@/i18n/hooks/useIntl'
import { Board } from '@/tectonic/components/Board'
import { GameOverSheet } from '@/tectonic/components/GameOverSheet'
import { GameProvider } from '@/tectonic/components/GameProvider'
import { Header } from '@/tectonic/components/Header'
import { Keypad } from '@/tectonic/components/Keypad'
import { Tools } from '@/tectonic/components/Tools'
import { styles } from './GameScreen.styles'

type GameScreenProps = {
  start: TectonicSession
  /** The real level of the puzzle. The generator can return a lower level than the one that the player asked for. */
  level: Level
  /** The header back button and Back to home on the game over sheet. */
  onBack(): void
  onNewPuzzle(): void | Promise<void>
  /** Give the screen a new React key in this callback: a retry is a new game. */
  onRetry(): void | Promise<void>
}

/** The Tectonic game screen. GameProvider reads start once. Give the screen a new React key for a new puzzle. */
export function GameScreen({ start, level, onBack, onNewPuzzle, onRetry }: GameScreenProps) {
  const intl = useIntl()
  return (
    <GameProvider start={start}>
      <ThemeStatusBar />
      <View testID="tectonic-screen" style={styles.screen}>
        <Header onBack={onBack} />
        <Text testID="tectonic-caption" style={styles.caption}>
          {intl.formatMessage(
            { id: 'tectonic.game.caption' },
            {
              level: intl.formatMessage({ id: LEVEL_LABELS[level] }),
              rows: start.layout.rows,
              cols: start.layout.cols,
            },
          )}
        </Text>
        <Board layout={start.layout} />
        <Tools />
        <Keypad layout={start.layout} />
        <GameOverSheet onRetry={onRetry} onNewPuzzle={onNewPuzzle} onHome={onBack} />
      </View>
    </GameProvider>
  )
}
