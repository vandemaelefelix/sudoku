import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import type { TectonicHintTechniqueId } from '@sudoku/core'
import { useTectonicStart } from '@/tectonic/hooks/useTectonicStart'
import { useFinishInfo } from '@/tectonic/hooks/useFinishInfo'
import { LoadingBoard } from '@/gameKit/components/LoadingBoard'
import { usePlayProgress } from '@/gameKit/hooks/usePlayProgress'
import { useSaveQueue } from '@/gameKit/hooks/useSaveQueue'
import { GameSaveContext } from '@/tectonic/hooks/useTectonicSession'
import { GameScreen } from '@/tectonic/screens/GameScreen'
import type { TectonicProgress } from '@/storage'

/** The Tectonic game in progress, with its save queue. */
export function PlayScreen() {
  const router = useRouter()
  const start = useTectonicStart()
  const home = useCallback(() => router.dismissTo('/'), [router])
  const { progress, setProgress } = usePlayProgress('tectonic', home)
  const { finish, reload } = useFinishInfo(progress)
  const save = useSaveQueue<TectonicProgress['game']>(progress?.id)

  // Each restart is a new game in progress with a new id: save() moved a lost game to the history,
  // so the store ignores later saves under the old id. A failed start keeps the old screen.
  const show = useCallback(
    async (started: TectonicProgress | null) => {
      if (started === null) return
      setProgress(started)
      await reload()
    },
    [setProgress, reload],
  )
  const learn = useCallback(
    (technique: TectonicHintTechniqueId) =>
      router.push({ pathname: '/tectonic/techniques/[id]', params: { id: technique } }),
    [router],
  )
  const newPuzzle = useCallback(async () => {
    if (progress === null) return
    // The start discards the game in progress. The win or loss must reach the history first (ADR-012).
    await save?.idle()
    await show(await start.newPuzzle(progress))
  }, [start, show, progress, save])
  const retry = useCallback(async () => {
    if (progress === null) return
    await save?.idle()
    await show(await start.retry(progress))
  }, [start, show, progress, save])

  // The size of the puzzle comes with the game, so the board is blank, with the shape of the middle preset.
  if (progress === null || save === null) return <LoadingBoard testID="tectonic-loading" rows={8} cols={7} caption />
  return (
    <GameSaveContext value={save}>
      {/* A new id mounts a new game screen. */}
      <GameScreen
        key={progress.id}
        start={progress.game}
        level={progress.level}
        finish={finish}
        onBack={home}
        onNewPuzzle={newPuzzle}
        onRetry={retry}
        onLearnTechnique={learn}
      />
    </GameSaveContext>
  )
}
