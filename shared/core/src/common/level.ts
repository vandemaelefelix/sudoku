export type Level = 'easy' | 'medium' | 'hard' | 'expert'

export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard', 'expert']

/**
 * Lower is better. The rank is the distance in levels. At the same distance, a level below the
 * wanted one beats a level above it, because a puzzle that is too easy is safer than one that is too hard.
 */
export function fallbackRank(graded: Level, wanted: Level): number {
  const gap = LEVELS.indexOf(graded) - LEVELS.indexOf(wanted)
  return Math.abs(gap) + (gap > 0 ? 0.5 : 0)
}
