export { createEmptyGrid, GRID_CELLS } from './sudoku/grid'
export type { Grid } from './sudoku/types'
export { solve, type SolveResult } from './sudoku/solver'
export { verifyGrid, type GridVerdict } from './sudoku/verify'
export { BOXES, COLUMNS, peersOf, ROWS, UNITS, UNITS_OF, unitKindOf } from './sudoku/units'
export type { UnitKind } from './sudoku/units'
export type { Completion, Digit, Game, GameStatus, MoveResult, Random, UndoStep } from './sudoku/game/types'
export { MAX_MISTAKES, UNDO_LIMIT } from './common/constants'
export { createGame } from './sudoku/game/createGame'
export type { NewGame } from './sudoku/game/createGame'
export { completeDigits, DIGITS, isSolved, isWrong, NOTHING_COMPLETED, valueAt } from './sudoku/game/completion'
export { hasMoves } from './sudoku/game/progress'
export {
  erase,
  fillHint,
  pause,
  place,
  resume,
  revealHint,
  select,
  shownBefore,
  tick,
  toggleNote,
  undo,
} from './sudoku/game/actions'
export { fromSavedGame, needsSave, SAVED_GAME_VERSION, toSavedGame } from './sudoku/game/savedGame'
export type { SavedGame } from './sudoku/game/savedGame'
export { generate, LEVELS } from './sudoku/generator'
export type { Level, Puzzle } from './sudoku/generator'
export { computeStreak, STREAK_WINDOW_DAYS } from './common/stats/streak'
export type { Streak } from './common/stats/streak'
export { countsForBestTime } from './common/stats/bestTime'
export type { CountedGameFacts } from './common/stats/bestTime'
export { formatClock, wholeSeconds } from './common/clock'
export { computeCandidates } from './sudoku/technique/candidates'
export { nextSteps } from './sudoku/technique/nextSteps'
export { playThrough } from './sudoku/technique/playThrough'
export type { PlayThrough, Position } from './sudoku/technique/playThrough'
export { stepWeight, TECHNIQUE_ORDER } from './sudoku/technique/order'
export type { Candidates, CellDigit, Step, TechniqueId, TechniqueRank } from './sudoku/technique/types'
export { choiceOf, CHOICE_MOVES, EASY_MIN_CHOICE, grade } from './sudoku/grading/grade'
export type { Grade } from './sudoku/grading/grade'
export { GRADE_ORDER, TECHNIQUE_LEVEL } from './sudoku/grading/levels'
export { MAX_HINT_STEPS, planHint } from './sudoku/hint/plan'
export { hintMessage } from './sudoku/hint/text'
export { HINT_MESSAGE_IDS } from './sudoku/hint/message'
export type { HintMessage, HintMessageId, HintPart, HintValue } from './sudoku/hint/message'
export { HINT_ORDER, HINT_TECHNIQUE_IDS, HINT_TECHNIQUES } from './sudoku/hint/techniques'
export { TECHNIQUE_PAGES, techniqueExample } from './sudoku/hint/pages'
export type { TechniqueExample, TechniquePage } from './sudoku/hint/pages'
export type { HintTechnique, HintTechniqueId } from './sudoku/hint/techniques'
export type { HintPlan, HintRung } from './sudoku/hint/types'
