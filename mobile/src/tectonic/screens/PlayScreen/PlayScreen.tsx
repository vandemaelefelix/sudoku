import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import type { TectonicHintTechniqueId } from '@sudoku/core'
import { View } from 'react-native'
import { useTectonicStart } from '@/tectonic/hooks/useTectonicStart'
import { usePlayProgress } from '@/tectonic/hooks/usePlayProgress'
import { useSaveQueue } from '@/tectonic/hooks/useSaveQueue'
import { GameSaveContext } from '@/tectonic/hooks/useTectonicSession'
import { GameScreen } from '@/tectonic/screens/GameScreen'
import type { TectonicProgress } from '@/storage'
import { styles } from './PlayScreen.styles'

/** The Tectonic game in progress, with its save queue. */
export function PlayScreen() {
  const router = useRouter()
  const start = useTectonicStart()
  const home = useCallback(() => router.dismissTo('/'), [router])
  const { progress, setProgress } = usePlayProgress(home)
  const save = useSaveQueue(progress?.id)

  // Each restart is a new game in progress with a new id: save() moved a lost game to the history,
  // so the store ignores later saves under the old id. A failed start keeps the old screen.
  const show = useCallback(
    (started: TectonicProgress | null) => {
      if (started !== null) setProgress(started)
    },
    [setProgress],
  )
  const learn = useCallback(
    (technique: TectonicHintTechniqueId) =>
      router.push({ pathname: '/tectonic/techniques/[id]', params: { id: technique } }),
    [router],
  )
  const newPuzzle = useCallback(async () => {
    if (progress !== null) show(await start.newPuzzle(progress))
  }, [start, show, progress])
  const retry = useCallback(async () => {
    if (progress !== null) show(await start.retry(progress))
  }, [start, show, progress])

  if (progress === null || save === null) return <View testID="tectonic-loading" style={styles.loading} />
  return (
    <GameSaveContext value={save}>
      {/* A new id mounts a new game screen. */}
      <GameScreen
        key={progress.id}
        start={progress.game}
        level={progress.level}
        onBack={home}
        onNewPuzzle={newPuzzle}
        onRetry={retry}
        onLearnTechnique={learn}
      />
    </GameSaveContext>
  )
}
