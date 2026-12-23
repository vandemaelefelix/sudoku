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
export { GAME_TYPES } from './common/gameType'
export type { GameType } from './common/gameType'
export { bestTimeKey, countsForBestTime } from './common/stats/bestTime'
export type { BestTimeKeyFacts, CountedGameFacts } from './common/stats/bestTime'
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
export {
  layoutFromRegions as tectonicLayoutFromRegions,
  makeLayout as makeTectonicLayout,
  makePuzzle as makeTectonicPuzzle,
  MAX_REGION_SIZE as TECTONIC_MAX_REGION_SIZE,
  peersOf as tectonicPeersOf,
  regionSizeOf as tectonicRegionSizeOf,
  touching as tectonicTouching,
} from './tectonic/layout'
export type { Layout as TectonicLayout, Puzzle as TectonicPuzzle } from './tectonic/layout'
export { findConflicts as findTectonicConflicts, isComplete as isTectonicComplete } from './tectonic/rules'
export type { Conflict as TectonicConflict } from './tectonic/rules'
export { colourRegions as colourTectonicRegions, TINT_COUNT as TECTONIC_TINT_COUNT } from './tectonic/colouring'
export { generate as generateTectonic, MIN_MAX_REGION_SIZE as TECTONIC_MIN_MAX_REGION_SIZE } from './tectonic/generator'
export type {
  GeneratedPuzzle as TectonicGeneratedPuzzle,
  GenerateOptions as TectonicGenerateOptions,
} from './tectonic/generator'
export {
  defaultMaxRegionSize as defaultTectonicMaxRegionSize,
  isAllowedPair as isTectonicPairAllowed,
  isPresetGame as isTectonicPresetGame,
  smallestMaxRegionSize as smallestTectonicMaxRegionSize,
  TECTONIC_PRESET_MAX_REGION_SIZE,
  TECTONIC_SIZES,
} from './tectonic/sizes'
export type { TectonicSize } from './tectonic/sizes'
export { computeCandidates as computeTectonicCandidates } from './tectonic/candidates'
export { gradePuzzle as gradeTectonic, solveByTechnique as solveTectonicByTechnique } from './tectonic/grade'
export type { Grade as TectonicGrade } from './tectonic/grade'
export {
  applyStep as applyTectonicStep,
  nextStep as nextTectonicStep,
  stateFromBoard as tectonicStateFromBoard,
  TECHNIQUE_LEVEL as TECTONIC_TECHNIQUE_LEVEL,
  TECHNIQUE_ORDER as TECTONIC_TECHNIQUE_ORDER,
} from './tectonic/techniques'
export type {
  CellDigit as TectonicCellDigit,
  State as TectonicState,
  Step as TectonicStep,
  TechniqueId as TectonicTechniqueId,
} from './tectonic/techniques'
export {
  HINT_MESSAGE_IDS as TECTONIC_HINT_MESSAGE_IDS,
  HINT_TECHNIQUE_ID as TECTONIC_HINT_TECHNIQUE_ID,
  HINT_TECHNIQUE_TEXT_KEYS as TECTONIC_HINT_TECHNIQUE_TEXT_KEYS,
  hintMessage as tectonicHintMessage,
  MAX_HINT_STEPS as TECTONIC_MAX_HINT_STEPS,
  planHint as planTectonicHint,
  rungsOf as tectonicRungsOf,
} from './tectonic/hint'
export type {
  HintMessage as TectonicHintMessage,
  HintMessageId as TectonicHintMessageId,
  HintPart as TectonicHintPart,
  HintPlan as TectonicHintPlan,
  HintRung as TectonicHintRung,
  HintTechniqueId as TectonicHintTechniqueId,
  HintValue as TectonicHintValue,
} from './tectonic/hint'
export { solve as solveTectonic } from './tectonic/solver'
export type { SolveResult as TectonicSolveResult } from './tectonic/solver'
export { verifyTectonic } from './tectonic/verify'
export {
  createGame as createTectonicGame,
  createGameFromPuzzle as createTectonicGameFromPuzzle,
  erase as eraseTectonic,
  isSolved as isTectonicSolved,
  place as placeTectonic,
  select as selectTectonic,
  toggleNote as toggleTectonicNote,
  undo as undoTectonic,
  valueAt as tectonicValueAt,
} from './tectonic/game'
export type {
  Game as TectonicGame,
  GameStatus as TectonicGameStatus,
  NewGame as NewTectonicGame,
  UndoStep as TectonicUndoStep,
} from './tectonic/game'
export { fromTectonicSavedGame, TECTONIC_SAVED_GAME_VERSION, toTectonicSavedGame } from './tectonic/savedGame'
export type { TectonicSavedGame, TectonicSession } from './tectonic/savedGame'
