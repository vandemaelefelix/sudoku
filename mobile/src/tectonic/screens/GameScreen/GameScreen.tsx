import { View } from 'react-native'
import type { TectonicSession } from '@sudoku/core'
import { ThemeStatusBar } from '@/components/ThemeStatusBar'
import { Board } from '@/tectonic/components/Board'
import { GameOverSheet } from '@/tectonic/components/GameOverSheet'
import { GameProvider } from '@/tectonic/components/GameProvider'
import { Header } from '@/tectonic/components/Header'
import { Keypad } from '@/tectonic/components/Keypad'
import { Tools } from '@/tectonic/components/Tools'
import { styles } from './GameScreen.styles'

type GameScreenProps = {
  start: TectonicSession
  /** The header back button and Back to home on the game over sheet. */
  onBack(): void
  onNewPuzzle(): void | Promise<void>
  /** Give the screen a new React key in this callback: a retry is a new game. */
  onRetry(): void | Promise<void>
}

/** The Tectonic game screen. GameProvider reads start once. Give the screen a new React key for a new puzzle. */
export function GameScreen({ start, onBack, onNewPuzzle, onRetry }: GameScreenProps) {
  return (
    <GameProvider start={start}>
      <ThemeStatusBar />
      <View testID="tectonic-screen" style={styles.screen}>
        <Header onBack={onBack} />
        <Board layout={start.layout} />
        <Tools />
        <Keypad layout={start.layout} />
        <GameOverSheet onRetry={onRetry} onNewPuzzle={onNewPuzzle} onHome={onBack} />
      </View>
    </GameProvider>
  )
}
