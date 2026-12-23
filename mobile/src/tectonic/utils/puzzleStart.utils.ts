import {
  createTectonicGame,
  generateTectonic,
  smallestTectonicMaxRegionSize,
  type GameType,
  type Level,
  type Random,
  type TectonicSession,
} from '@sudoku/core'
import { createStartRunner } from '@/gameKit/utils/puzzleStart.utils'
import type { PuzzleRepository, TectonicProgress } from '@/storage'
import { SEED_COUNT } from '@/tectonic/constants/start.constants'
import type { TectonicScannedStart } from '@/tectonic/utils/play.utils'

type PuzzleStartDeps = {
  puzzles: PuzzleRepository
  /** The Clerk user ID at the start, or null when signed out. A replaced game, when abandoned, gets it (ADR-028). */
  owner: string | null
  /** The question before a new game ends the game in progress. It resolves true for New game. */
  confirmReplace(game: GameType): Promise<boolean>
  random?: Random
}

export type GridSize = { rows: number; cols: number }

export type NewGameOptions = {
  /** Maximum region size from 4 to 9, and from 5 on a grid over 64 cells. Defaults to the generator value (5, or 6 when a side is over 12). */
  maxRegionSize?: number | undefined
  /** Runs after replace confirmation and before generation starts. */
  beforeGenerate?: (() => Promise<void>) | undefined
  /** Runs when generation or storage fails. */
  onFailed?: ((error: unknown) => void) | undefined
}

/**
 * Each start gives the new game in progress, or null. null means that the player cancelled, that another start runs or that the start failed.
 * A failure writes a warning, so a caller shows no error unless it passes onFailed.
 * opened runs when the repository knows the new game and the write still runs. A caller navigates there.
 */
export type TectonicStart = {
  /** A generated puzzle of the size and level. Asks first when a Tectonic game is in progress. */
  newGame(size: GridSize, level: Level, opened?: () => void, options?: NewGameOptions): Promise<TectonicProgress | null>
  /** A checked scan, at the level of its grade. Asks first when a Tectonic game is in progress. */
  playScan(scan: TectonicScannedStart, opened?: () => void): Promise<TectonicProgress | null>
  /** A generated puzzle of the size and level of a game that is over. */
  newPuzzle(from: TectonicProgress): Promise<TectonicProgress | null>
  /** The puzzle of a game that is over, from its first state. It is a new game in progress with a new id and the same seed. */
  retry(from: TectonicProgress): Promise<TectonicProgress | null>
}

/** A game of its layout, givens and solution, with no time and no hints used. */
function freshSession(
  game: Pick<TectonicSession, 'layout' | 'givens' | 'solution' | 'maxRegionSize'>,
): TectonicSession {
  return {
    ...createTectonicGame(game),
    playedMs: 0,
    hintsUsed: 0,
    ...(game.maxRegionSize === undefined ? {} : { maxRegionSize: game.maxRegionSize }),
  }
}

/** The one way to start a Tectonic game. One start runs at a time, because start() discards the game before it. */
export function createTectonicStart({
  puzzles,
  owner,
  confirmReplace,
  random = Math.random,
}: PuzzleStartDeps): TectonicStart {
  const run = createStartRunner({ puzzles, gameType: 'tectonic', confirmReplace })

  const startWith = (
    make: () => Omit<TectonicProgress, 'id'>,
    options: {
      ask: boolean
      opened?: (() => void) | undefined
      beforeStart?: (() => Promise<void>) | undefined
      onFailed?: ((error: unknown) => void) | undefined
    },
  ) => run(() => puzzles.start({ gameType: 'tectonic', ...make(), owner }), options)

  const generated =
    ({ rows, cols }: GridSize, requested: Level, maxRegionSize?: number) =>
    () => {
      const seed = Math.floor(random() * SEED_COUNT)
      const made = generateTectonic(
        seed,
        rows,
        cols,
        requested,
        maxRegionSize === undefined ? undefined : { maxRegionSize },
      )
      return {
        level: made.level,
        source: 'generated' as const,
        seed,
        game: freshSession({ ...made, maxRegionSize: made.maxRegionSize }),
      }
    }

  return {
    newGame: (size, level, opened, options) =>
      startWith(generated(size, level, options?.maxRegionSize), {
        ask: true,
        opened,
        beforeStart: options?.beforeGenerate,
        onFailed: options?.onFailed,
      }),
    playScan: ({ puzzle, solution, entries, level }, opened) =>
      startWith(
        () => ({
          level,
          source: 'scanned',
          seed: null,
          game: { ...freshSession({ layout: puzzle.layout, givens: puzzle.givens, solution }), entries },
        }),
        { ask: true, opened },
      ),
    newPuzzle: ({ level, game }) => {
      const { rows, cols } = game.layout
      // A saved game can hold a size that the generator now refuses for its grid (ADR-036).
      const maxRegionSize =
        game.maxRegionSize === undefined
          ? undefined
          : Math.max(game.maxRegionSize, smallestTectonicMaxRegionSize(rows, cols))
      return startWith(generated(game.layout, level, maxRegionSize), { ask: false })
    },
    retry: ({ level, source, seed, game }) =>
      startWith(() => ({ level, source, seed, game: freshSession(game) }), { ask: false }),
  }
}
