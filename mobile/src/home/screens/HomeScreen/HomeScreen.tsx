import { useFocusEffect, useNavigation, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { defaultTectonicMaxRegionSize, type GameType, type Level, type TectonicSize } from '@sudoku/core'
import { useHomeGame } from '@/preferences/hooks/useHomeGame'
import { useIntl } from '@/i18n/hooks/useIntl'
import { usePuzzleStart } from '@/sudoku/hooks/usePuzzleStart'
import { useTectonicStart } from '@/tectonic/hooks/useTectonicStart'
import { CustomSheet, type CustomDraft } from '@/home/components/CustomSheet'
import { HomeMenu } from '@/home/components/HomeMenu'
import { LevelPicker } from '@/home/components/LevelPicker'
import { LoadingGrid } from '@/home/components/LoadingGrid'
import { useCustomTectonicSettings } from '@/home/hooks/useCustomTectonicSettings'
import type { CustomTectonicSettings } from '@/home/utils/customTectonicSetting.utils'
import { loadHomeStats, type HomeStats } from '@/home/utils/homeStats.utils'
import { useIncludeScanned } from '@/stats/hooks/useIncludeScanned'
import { useGameStorage } from '@/storage/hooks/useGameStorage'
import { useOwner } from '@/storage/hooks/useOwner'
import { afterPaint } from '@/utils/frame.utils'
import { devWarn, errorMessage } from '@/utils/log.utils'
import { startMeasures } from '@/utils/measure.utils'

/** Milliseconds. The loading grid goes by then, also when no transition event arrives: it blocks all input. */
const COVER_MAX_MS = 1500

/** The one event of the native stack that Home listens to. */
type Transitions = {
  addListener(type: 'transitionEnd', listener: (event: { data: { closing: boolean } }) => void): () => void
}

function draftOf(settings: CustomTectonicSettings): CustomDraft {
  return {
    rows: settings.rows,
    cols: settings.cols,
    maxRegionChoice:
      settings.maxRegionSize === defaultTectonicMaxRegionSize(settings.rows, settings.cols)
        ? null
        : settings.maxRegionSize,
    level: settings.level,
  }
}

export function HomeScreen() {
  const router = useRouter()
  const navigation = useNavigation<Transitions>()
  const intl = useIntl()
  const { puzzles, stats } = useGameStorage()
  const { includeScanned } = useIncludeScanned()
  const owner = useOwner()
  const puzzleStart = usePuzzleStart()
  const tectonicStart = useTectonicStart()
  const { game, setGame } = useHomeGame()
  const { settings: customSettings, setSettings: setCustomSettings } = useCustomTectonicSettings()
  // peek() knows the game when a screen before read or started it. Else the menu waits for the focus read.
  const [continueLevel, setContinueLevel] = useState<Level | null | undefined>(() => {
    const known = puzzles.peek('sudoku')
    return known === undefined ? undefined : (known?.level ?? null)
  })
  const [tectonic, setTectonic] = useState(() => puzzles.peek('tectonic'))
  const [pickedSize, setPickedSize] = useState<TectonicSize | null>(null)
  const [customOpen, setCustomOpen] = useState(false)
  const [customDraft, setCustomDraft] = useState<CustomDraft>(() => draftOf(customSettings))
  const [customError, setCustomError] = useState<string | null>(null)
  const [loading, setLoading] = useState<{ rows: number; cols: number; level: Level } | null>(null)
  // True from the push of a Tectonic game until its screen covers Home. Without it, Home shows for a moment.
  const [leaving, setLeaving] = useState(false)
  useEffect(() => {
    if (!leaving) return
    const uncover = () => {
      setLeaving(false)
      setLoading(null)
    }
    const unsubscribe = navigation.addListener('transitionEnd', ({ data }) => {
      if (data.closing) uncover()
    })
    const timer = setTimeout(uncover, COVER_MAX_MS)
    return () => {
      unsubscribe()
      clearTimeout(timer)
    }
  }, [leaving, navigation])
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

  const openCustom = () => {
    setCustomError(null)
    setCustomDraft(draftOf(customSettings))
    setCustomOpen(true)
  }

  const startPreset = async (level: Level) => {
    const size = pickedSize
    if (size === null || loading !== null) return
    await tectonicStart.newGame(
      { rows: size.rows, cols: size.cols },
      level,
      () => {
        setPickedSize(null)
        setLeaving(true)
        router.push('/tectonic')
      },
      {
        beforeGenerate: async () => {
          setLoading({ rows: size.rows, cols: size.cols, level })
          await afterPaint()
        },
        onFailed: () => {
          setLoading(null)
        },
      },
    )
  }

  const startCustom = async (chosen: CustomTectonicSettings) => {
    if (loading !== null) return
    await tectonicStart.newGame(
      { rows: chosen.rows, cols: chosen.cols },
      chosen.level,
      () => {
        // Remember the asked settings, not the real level after a generator miss (ADR-036).
        setCustomSettings(chosen)
        setCustomOpen(false)
        setCustomError(null)
        setLeaving(true)
        router.push('/tectonic')
      },
      {
        maxRegionSize: chosen.maxRegionSize,
        beforeGenerate: async () => {
          setCustomError(null)
          setLoading({ rows: chosen.rows, cols: chosen.cols, level: chosen.level })
          await afterPaint()
        },
        onFailed: () => {
          setLoading(null)
          setCustomError(intl.formatMessage({ id: 'tectonic.custom.noGrid' }))
        },
      },
    )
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
        onTectonicSize={setPickedSize}
        onTectonicCustom={openCustom}
        // navigate, not push: a second tap finds the open screen on top and pushes no second copy.
        // Two game screens for one game each save, so the older one can overwrite newer moves.
        onContinue={() => router.navigate(game === 'sudoku' ? '/game' : '/tectonic')}
        onScan={() => router.navigate('/scan')}
        onSettings={() => router.navigate('/settings')}
        // navigate, like Continue: a second tap finds the open screen and pushes no second copy.
        onStats={() => router.navigate('/stats')}
      />
      <LevelPicker
        size={loading === null ? pickedSize : null}
        // The loading grid is a modal too, so the sheet must be gone when it opens.
        animateClose={loading === null}
        onPick={startPreset}
        onClose={() => setPickedSize(null)}
      />
      <CustomSheet
        visible={customOpen && loading === null}
        animateClose={loading === null}
        draft={customDraft}
        error={customError}
        onChange={setCustomDraft}
        onStart={startCustom}
        onClose={() => setCustomOpen(false)}
      />
      <LoadingGrid target={loading} />
    </>
  )
}
