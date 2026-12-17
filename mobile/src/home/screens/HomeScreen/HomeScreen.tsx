import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import type { Level } from '@sudoku/core'
import { useHomeGame } from '@/preferences/hooks/useHomeGame'
import { usePuzzleStart } from '@/sudoku/hooks/usePuzzleStart'
import { DEFAULT_START } from '@/tectonic/constants/start.constants'
import { useTectonicStart } from '@/tectonic/hooks/useTectonicStart'
import { HomeMenu } from '@/home/components/HomeMenu'
import { loadHomeStats, type HomeStats } from '@/home/utils/homeStats.utils'
import { useIncludeScanned } from '@/stats/hooks/useIncludeScanned'
import { useGameStorage } from '@/storage/hooks/useGameStorage'
import { useOwner } from '@/storage/hooks/useOwner'
import { devWarn, errorMessage } from '@/utils/log.utils'
import { startMeasures } from '@/utils/measure.utils'

export function HomeScreen() {
  const router = useRouter()
  const { puzzles, stats } = useGameStorage()
  const { includeScanned } = useIncludeScanned()
  const owner = useOwner()
  const puzzleStart = usePuzzleStart()
  const tectonicStart = useTectonicStart()
  const { game, setGame } = useHomeGame()
  // peek() knows the game when a screen before read or started it. Else the menu waits for the focus read.
  const [continueLevel, setContinueLevel] = useState<Level | null | undefined>(() => {
    const known = puzzles.peek('sudoku')
    return known === undefined ? undefined : (known?.level ?? null)
  })
  const [tectonicLevel, setTectonicLevel] = useState<Level | null | undefined>(() => {
    const known = puzzles.peek('tectonic')
    return known === undefined ? undefined : (known?.level ?? null)
  })
  const [homeStats, setHomeStats] = useState<HomeStats | null | undefined>(undefined)

  useFocusEffect(
    useCallback(() => {
      let live = true
      puzzles
        .current('sudoku')
        .then((progress) => {
          if (live) setContinueLevel(progress?.level ?? null)
        })
        .catch((error: unknown) => {
          devWarn('storage', `The game in progress does not load: ${errorMessage(error)}`)
          // The menu waits for an answer. Without one it shows without Continue: a new game still works.
          if (live) setContinueLevel(null)
        })
      puzzles
        .current('tectonic')
        .then((progress) => {
          if (live) setTectonicLevel(progress?.level ?? null)
        })
        .catch((error: unknown) => {
          devWarn('storage', `The Tectonic game in progress does not load: ${errorMessage(error)}`)
          if (live) setTectonicLevel(null)
        })
      loadHomeStats(stats, { includeScanned, owner })
        .then((loaded) => {
          if (live) setHomeStats(loaded)
        })
        .catch((error: unknown) => {
          devWarn('storage', `The stats do not load: ${errorMessage(error)}`)
          // The menu waits for an answer. Without one it shows without the card: a new game still works.
          if (live) setHomeStats(null)
        })
      return () => {
        live = false
      }
    }, [puzzles, stats, includeScanned, owner]),
  )

  // QR-12: the menu is ready for a tap once it knows whether a game is in progress.
  useEffect(() => {
    if (continueLevel !== undefined) startMeasures.homeShown()
  }, [continueLevel])

  // The game screen opens on peek() while the write runs, so the push follows the tap at once.
  const newGame = (level: Level) => puzzleStart.newGame(level, () => router.push('/game'))

  const newTectonic = () => tectonicStart.newGame(DEFAULT_START, DEFAULT_START.level, () => router.push('/tectonic'))

  const shownContinue = game === 'sudoku' ? continueLevel : tectonicLevel

  return (
    <HomeMenu
      game={game}
      continueLevel={shownContinue}
      stats={homeStats}
      onGameChange={setGame}
      onNewGame={newGame}
      tectonicStart={DEFAULT_START}
      onNewTectonic={newTectonic}
      // navigate, not push: a second tap finds the open screen on top and pushes no second copy.
      // Two game screens for one game each save, so the older one can overwrite newer moves.
      onContinue={() => router.navigate(game === 'sudoku' ? '/game' : '/tectonic')}
      onScan={() => router.navigate('/scan')}
      onSettings={() => router.navigate('/settings')}
      // navigate, like Continue: a second tap finds the open screen and pushes no second copy.
      onStats={() => router.navigate('/stats')}
    />
  )
}
