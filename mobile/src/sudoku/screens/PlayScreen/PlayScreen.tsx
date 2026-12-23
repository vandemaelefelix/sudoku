import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import type { TechniqueId } from '@sudoku/core'
import { GameSaveContext } from '@/sudoku/hooks/useGameSession'
import { useBestTimes } from '@/sudoku/hooks/useBestTimes'
import { LoadingBoard } from '@/gameKit/components/LoadingBoard'
import { usePlayProgress } from '@/gameKit/hooks/usePlayProgress'
import { boardEdges, sudokuBoard } from '@/gameKit/utils/boardModel.utils'
import { usePuzzleStart } from '@/sudoku/hooks/usePuzzleStart'
import { useSaveQueue } from '@/sudoku/hooks/useSaveQueue'
import { GameScreen } from '@/sudoku/screens/GameScreen'
import type { SavedProgress } from '@/storage'
import { startMeasures } from '@/utils/measure.utils'

const EDGES = boardEdges(sudokuBoard())

/** The game in progress, with its save queue and its best times. See usePlayProgress. */
export function PlayScreen() {
  const router = useRouter()
  const puzzleStart = usePuzzleStart()
  const home = useCallback(() => router.dismissTo('/'), [router])
  const learn = useCallback(
    (technique: TechniqueId) => router.push({ pathname: '/techniques/[technique]', params: { technique } }),
    [router],
  )
  const { progress, setProgress } = usePlayProgress('sudoku', home, startMeasures.boardShown)
  const { finish, reload } = useBestTimes(progress)
  const save = useSaveQueue(progress?.id)

  // Each restart is a new game in progress with a new id: save() moved a lost game to the history,
  // so the store ignores later saves under the old id. A failed start keeps the old screen.
  const show = useCallback(
    async (started: SavedProgress | null) => {
      if (started === null) return
      setProgress(started)
      await reload()
    },
    [setProgress, reload],
  )

  // The promises let the sheet rise again when the start fails.
  const newPuzzle = useCallback(async () => {
    if (progress === null) return
    // The start discards the game in progress. The win or loss must reach the history first (ADR-012).
    await save?.idle()
    await show(await puzzleStart.newPuzzle(progress))
  }, [puzzleStart, show, progress, save])

  const retry = useCallback(async () => {
    if (progress === null) return
    await save?.idle()
    await show(await puzzleStart.retry(progress))
  }, [puzzleStart, show, progress, save])

  // A game that the repository does not know yet: the empty grid shows until it arrives.
  if (progress === null || save === null) return <LoadingBoard testID="play-loading" rows={9} cols={9} edges={EDGES} />
  return (
    <GameSaveContext value={save}>
      {/* A new id mounts a new game screen. A Game in start resumes as it was saved (startSession). */}
      <GameScreen
        key={progress.id}
        start={progress.game}
        finish={finish}
        onBack={home}
        onNewPuzzle={newPuzzle}
        onRetry={retry}
        onLearnTechnique={learn}
      />
    </GameSaveContext>
  )
}
