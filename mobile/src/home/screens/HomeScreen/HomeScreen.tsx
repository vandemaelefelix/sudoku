import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import type { GameType, Level } from '@sudoku/core'
import { useHomeGame } from '@/preferences/hooks/useHomeGame'
import { usePuzzleStart } from '@/sudoku/hooks/usePuzzleStart'
import { useTectonicStart } from '@/tectonic/hooks/useTectonicStart'
import { HomeMenu } from '@/home/components/HomeMenu'
import { SizePicker } from '@/home/components/SizePicker'
import { loadHomeStats, type HomeStats } from '@/home/utils/homeStats.utils'
import { useIncludeScanned } from '@/stats/hooks/useIncludeScanned'
import { useGameStorage } from '@/storage/hooks/useGameStorage'
import { useOwner } from '@/storage/hooks/useOwner'
import { afterPaint } from '@/utils/frame.utils'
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
  const [tectonic, setTectonic] = useState(() => puzzles.peek('tectonic'))
  const [starting, setStarting] = useState(false)
  const [pickedLevel, setPickedLevel] = useState<Level | null>(null)
  // One entry per game, so a switch of the slider shows the numbers of its side at once.
  const [homeStats, setHomeStats] = useState<Record<GameType, HomeStats | null | undefined>>({
    sudoku: undefined,
    tectonic: undefined,
  })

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
          if (live) setTectonic(progress)
        })
        .catch((error: unknown) => {
          devWarn('storage', `The Tectonic game in progress does not load: ${errorMessage(error)}`)
          if (live) setTectonic(null)
        })
      for (const side of ['sudoku', 'tectonic'] as const) {
        loadHomeStats(stats, { includeScanned, owner }, side)
          .then((loaded) => {
            if (live) setHomeStats((all) => ({ ...all, [side]: loaded }))
          })
          .catch((error: unknown) => {
            devWarn('storage', `The stats do not load: ${errorMessage(error)}`)
            // The menu waits for an answer. Without one it shows without the card: a new game still works.
            if (live) setHomeStats((all) => ({ ...all, [side]: null }))
          })
      }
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

  // The sheet shows its busy state first. The generator blocks the JS thread, so it starts after the next paint (issue #359: 11x9 Expert takes 1 to 2 s).
  const newTectonic = async (size: { rows: number; cols: number }) => {
    const level = pickedLevel
    if (level === null || starting) return
    setStarting(true)
    await afterPaint()
    try {
      await tectonicStart.newGame(size, level, () => {
        setPickedLevel(null)
        router.push('/tectonic')
      })
    } finally {
      setPickedLevel(null)
      setStarting(false)
    }
  }

  const tectonicLevel = tectonic === undefined ? undefined : (tectonic?.level ?? null)
  const shownContinue = game === 'sudoku' ? continueLevel : tectonicLevel
  const layout = game === 'tectonic' ? tectonic?.game.layout : undefined

  return (
    <>
      <HomeMenu
        game={game}
        continueLevel={shownContinue}
        continueSize={layout && { rows: layout.rows, cols: layout.cols }}
        stats={homeStats[game]}
        onGameChange={setGame}
        onNewGame={newGame}
        onTectonicLevel={setPickedLevel}
        // navigate, not push: a second tap finds the open screen on top and pushes no second copy.
        // Two game screens for one game each save, so the older one can overwrite newer moves.
        onContinue={() => router.navigate(game === 'sudoku' ? '/game' : '/tectonic')}
        onScan={() => router.navigate('/scan')}
        onSettings={() => router.navigate('/settings')}
        // navigate, like Continue: a second tap finds the open screen and pushes no second copy.
        onStats={() => router.navigate('/stats')}
      />
      <SizePicker level={pickedLevel} busy={starting} onPick={newTectonic} onClose={() => setPickedLevel(null)} />
    </>
  )
}
