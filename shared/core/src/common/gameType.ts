/** The games of the app. Storage and the stats take their game type from here. */
export const GAME_TYPES = ['sudoku', 'tectonic'] as const
export type GameType = (typeof GAME_TYPES)[number]
