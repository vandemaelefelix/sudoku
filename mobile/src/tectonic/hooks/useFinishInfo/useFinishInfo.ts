import { useCallback, useEffect, useMemo, useState } from 'react'
import { defaultTectonicMaxRegionSize, isTectonicPresetGame } from '@sudoku/core'
import { useIncludeScanned } from '@/stats/hooks/useIncludeScanned'
import type { BestTimes, GameKey, TectonicProgress } from '@/storage'
import { useGameStorage } from '@/storage/hooks/useGameStorage'
import { useOwner } from '@/storage/hooks/useOwner'
import type { FinishInfo } from '@/tectonic/utils/finish.utils'
import { devWarn, errorMessage } from '@/utils/log.utils'
import { deviceTimeZone } from '@/utils/timeZone.utils'

/**
 * The best times load after the game: they change only when a game finishes. reload reads them again after a restart.
 * finish is undefined until they load, because the card compares against the best time before this game.
 * The streak loads again after each write to the history, so it includes the game that just finished.
 */
export function useFinishInfo(progress: TectonicProgress | null) {
  const { history, stats, subscribe } = useGameStorage()
  const owner = useOwner()
  const { includeScanned } = useIncludeScanned()
  // The times belong to a size. After a size change they are stale, and the card waits for the new ones.
  const [loaded, setLoaded] = useState<{ size: string; times: BestTimes } | null>(null)
  const [streak, setStreak] = useState<number | null>(null)
  const rows = progress?.game.layout.rows
  const cols = progress?.game.layout.cols
  const size = `${rows}x${cols}`
  const best = loaded !== null && loaded.size === size ? loaded.times : null
  const key = useMemo<GameKey | null>(
    () => (rows === undefined || cols === undefined ? null : { game: 'tectonic', size: { rows, cols } }),
    [rows, cols],
  )

  const reload = useCallback(async () => {
    if (key === null) return
    try {
      setLoaded({ size, times: await history.bestTimes(key, owner) })
    } catch (error) {
      devWarn('storage', `The best times do not load: ${errorMessage(error)}`)
    }
  }, [history, owner, key, size])

  useEffect(() => {
    if (key === null) return
    let live = true
    history
      .bestTimes(key, owner)
      .then((times) => live && setLoaded({ size, times }))
      .catch((error: unknown) => {
        devWarn('storage', `The best times do not load: ${errorMessage(error)}`)
        // Without best times the card still shows. It then knows no best time before this game.
        if (live) setLoaded({ size, times: {} })
      })
    return () => {
      live = false
    }
  }, [history, owner, key, size])

  useEffect(() => {
    let live = true
    const load = () =>
      stats
        .streak(deviceTimeZone(), { includeScanned, owner })
        .then((value) => live && setStreak(value.current))
        .catch((error: unknown) => devWarn('storage', `The streak does not load: ${errorMessage(error)}`))
    void load()
    const stop = subscribe(() => void load())
    return () => {
      live = false
      stop()
    }
  }, [stats, subscribe, includeScanned, owner])

  const finish = useMemo<FinishInfo | undefined>(() => {
    if (progress === null || best === null || rows === undefined || cols === undefined) return undefined
    const maxRegionSize = progress.game.maxRegionSize ?? defaultTectonicMaxRegionSize(rows, cols)
    const isPreset = progress.source === 'generated' && isTectonicPresetGame(rows, cols, progress.level, maxRegionSize)
    return {
      level: progress.level,
      source: progress.source,
      seed: progress.seed,
      bestBeforeMs: isPreset ? (best[progress.level] ?? null) : null,
      isPreset,
      streak,
    }
  }, [progress, best, streak, rows, cols])
  return { finish, reload }
}
