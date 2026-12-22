import {
  eraseTectonic,
  placeTectonic,
  selectTectonic,
  toggleTectonicNote,
  undoTectonic,
  type TectonicCellDigit,
  type TectonicGame,
  type TectonicSession,
} from '@sudoku/core'
import type { Mark } from '@/gameKit/utils/mark.utils'
import type { MoveHapticInput } from '@/gameKit/utils/move.utils'
import type { CellPulseTrigger } from '@/utils/pulse.utils'
import { completeDigits } from './keypad.utils'
import { newlyCompleteRegions } from './region.utils'
import {
  hintAfter,
  hintCard,
  hintErase,
  hintFill,
  hintTool,
  withHint,
  type HintCardAction,
  type OpenHint,
} from './hintSession.utils'

/**
 * A game and the screen state around it. The core game has no pause, so pause belongs to the screen and the saved game
 * does not keep it (a resumed game starts paused only when the app left the foreground, and the player resumes it).
 * board is the game at its last change other than time: a clock tick keeps the same board object, so the grid does not
 * render each second. Its playedMs is stale: read game.playedMs for the time.
 */
export type Session = {
  game: TectonicSession
  board: TectonicSession
  paused: boolean
  /** Digit keys write notes instead of numbers. It belongs to the screen, not to the rules, and the saved game does not keep it. */
  notesMode: boolean
  /** The answers that this session showed, so each counts once as a hint used. The saved game keeps neither them nor the open hint. */
  shownAnswers: readonly TectonicCellDigit[]
  hint: OpenHint | null
  move: MoveHapticInput | null
  mark: Mark | null
  pulseTrigger: CellPulseTrigger | null
  /** True when the latest selection came from a direct cell tap rather than a hint or move. */
  selectedByTap: boolean
  effectId: number
}

export type SessionAction =
  | { type: 'select'; cell: number }
  | { type: 'digit'; digit: number }
  | { type: 'erase' }
  | { type: 'undo' }
  | { type: 'toggleNotesMode' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'tick'; elapsedMs: number }
  | { type: 'hint' }
  | { type: HintCardAction }

export function startSession(game: TectonicSession): Session {
  return {
    game,
    board: game,
    paused: false,
    notesMode: false,
    shownAnswers: [],
    hint: null,
    move: null,
    mark: null,
    pulseTrigger: null,
    selectedByTap: false,
    effectId: 0,
  }
}

/** The core returns the same game when an action changes nothing. The session then stays the same too. */
function through(session: Session, change: (game: TectonicGame) => TectonicGame): Session {
  const next = change(session.game)
  return next === session.game ? session : { ...session, game: { ...session.game, ...next } }
}

function step(session: Session, action: SessionAction): Session {
  const { game, paused } = session
  if (action.type === 'resume') return paused ? { ...session, paused: false } : session
  if (action.type === 'pause') return paused || game.status !== 'playing' ? session : { ...session, paused: true }
  if (paused) return session
  switch (action.type) {
    case 'select':
      return through(session, (current) => selectTectonic(current, action.cell))
    case 'digit':
      return through(session, (current) =>
        session.notesMode ? toggleTectonicNote(current, action.digit) : placeTectonic(current, action.digit),
      )
    case 'toggleNotesMode':
      return game.status === 'playing' ? { ...session, notesMode: !session.notesMode } : session
    case 'erase':
      return through(session, eraseTectonic)
    case 'undo':
      return through(session, undoTectonic)
    case 'hint':
      return hintTool(session)
    case 'hintMore':
    case 'hintAnswer':
    case 'hintNext':
    case 'hintClose':
      return hintCard(session, action.type)
    case 'hintFill':
      return hintFill(session)
    case 'hintErase':
      return hintErase(session, (current, cell) => ({ ...current, ...eraseTectonic(selectTectonic(current, cell)) }))
    case 'tick':
      if (game.status !== 'playing') return session
      return { ...session, game: { ...game, playedMs: game.playedMs + action.elapsedMs } }
  }
}

function moveKind(action: SessionAction, notesMode: boolean): MoveHapticInput['kind'] | null {
  switch (action.type) {
    case 'digit':
      return notesMode ? 'note' : 'number'
    case 'erase':
    case 'hintErase':
      return 'erase'
    case 'undo':
      return 'undo'
    case 'hintFill':
      return 'hint'
    default:
      return null
  }
}

function nextMove(before: Session, after: Session, action: SessionAction): MoveHapticInput | null {
  if (after.game === before.game) return before.move
  const kind = moveKind(action, before.notesMode)
  if (kind === null) return before.move
  const mistake = after.game.mistakes > before.game.mistakes
  const completedGrid = after.game.status === 'won' && before.game.status !== 'won'
  const regionDone = newlyCompleteRegions(before.game, after.game).length > 0
  const digitDone =
    !mistake && kind !== 'undo' && completeDigits(after.game).length > completeDigits(before.game).length
  return { kind, mistake, completedGrid, completedUnitOrDigit: regionDone || digitDone }
}

export function reduceSession(session: Session, action: SessionAction): Session {
  const stepped = step(session, action)
  const next = action.type === 'tick' ? stepped : withHint(stepped, hintAfter(session, stepped, action))
  if (action.type === 'tick' || next.board === next.game) return next
  const move = nextMove(session, next, action)
  const kind = moveKind(action, session.notesMode)
  const changedCell = next.game.entries.findIndex((value, index) => value !== session.game.entries[index])
  const effectCell = changedCell !== -1 ? changedCell : next.game.selected
  let effectId = next.effectId
  let mark = next.mark
  if (kind !== null && effectCell !== null) {
    if (move?.mistake) mark = { id: ++effectId, cell: effectCell, kind: 'mistake' }
    else if (kind === 'hint') mark = { id: ++effectId, cell: effectCell, kind: 'hint' }
    else if (kind === 'undo' && changedCell !== -1) mark = { id: ++effectId, cell: changedCell, kind: 'undo' }
    else mark = null
  } else if (kind !== null) {
    mark = null
  }
  let pulseTrigger = next.pulseTrigger
  if (kind !== null && kind !== 'undo' && !move?.mistake) {
    const regions = newlyCompleteRegions(session.game, next.game)
    const won = next.game.status === 'won' && session.game.status !== 'won'
    if (won || regions.length > 0) {
      const cells = won
        ? next.game.solution.map((_, cell) => cell)
        : regions.flatMap((region) => next.game.layout.regions[region]!)
      pulseTrigger = { id: ++effectId, origin: effectCell ?? 0, cells }
    }
  }
  const selectedChanged = next.game.selected !== session.game.selected
  const selectedByTap = selectedChanged ? action.type === 'select' : next.selectedByTap
  return { ...next, board: next.game, move, mark, pulseTrigger, selectedByTap, effectId }
}

export function canUndo(game: TectonicGame): boolean {
  return undoTectonic(game) !== game
}

export function canErase(game: TectonicGame): boolean {
  return eraseTectonic(game) !== game
}
