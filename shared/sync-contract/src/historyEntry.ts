import { z } from 'zod'
import { HISTORY_ENTRY_VERSION, MAX_GRID_SIDE, MAX_SEED } from './limits'

// The same values as the history table of the app (ADR-023).
export const levelSchema = z.enum(['easy', 'medium', 'hard', 'expert'])
export const puzzleSourceSchema = z.enum(['generated', 'scanned'])
export const gameTypeSchema = z.enum(['sudoku', 'tectonic'])
export const gameResultSchema = z.enum(['won', 'lost', 'abandoned'])

// Only the form of Date.toISOString(). The server compares updatedAt as a string in a DynamoDB condition (ADR-028).
const utcTime = z.iso.datetime({ precision: 3 })
const count = z.int().min(0)
const gridSide = z.int().min(1).max(MAX_GRID_SIDE)

/** One finished game on the wire. The server keeps syncedAt to itself (ADR-028). */
export const historyEntrySchema = z
  .object({
    schemaVersion: z.literal(HISTORY_ENTRY_VERSION),
    id: z.uuid(),
    // An entry from an app without Tectonic has no game, rows or cols. The defaults read it as a 9 by 9 Sudoku (ADR-036).
    game: gameTypeSchema.default('sudoku'),
    rows: gridSide.default(9),
    cols: gridSide.default(9),
    // An entry from before custom Tectonic games has no maxRegionSize. Null falls back to the preset check (ADR-036).
    maxRegionSize: z.int().min(4).max(9).nullable().default(null),
    level: levelSchema,
    source: puzzleSourceSchema,
    result: gameResultSchema,
    seed: z.int().min(0).max(MAX_SEED).nullable(),
    playedMs: count,
    mistakes: count,
    hintsUsed: count,
    finishedAt: utcTime,
    createdAt: utcTime,
    updatedAt: utcTime,
    deletedAt: utcTime.nullable(),
  })
  // A Sudoku grid is always 9 by 9. A Tectonic size stays loose, because a scan keeps the size that it finds.
  .refine((entry) => entry.game !== 'sudoku' || (entry.rows === 9 && entry.cols === 9), {
    message: 'A Sudoku entry is 9 by 9',
    path: ['rows'],
  })
  .refine((entry) => entry.game !== 'sudoku' || entry.maxRegionSize === null, {
    message: 'A Sudoku entry has no maximum region size',
    path: ['maxRegionSize'],
  })

export type Level = z.infer<typeof levelSchema>
export type PuzzleSource = z.infer<typeof puzzleSourceSchema>
export type GameType = z.infer<typeof gameTypeSchema>
export type GameResult = z.infer<typeof gameResultSchema>
export type HistoryEntry = z.infer<typeof historyEntrySchema>
