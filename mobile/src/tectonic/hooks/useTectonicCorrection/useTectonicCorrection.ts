import { useCallback, useMemo, useState } from 'react'
import type { Level, TectonicLayout, TectonicPuzzle } from '@sudoku/core'
import {
  checkDraft,
  type Draft,
  type DraftIssues,
  draftFromScan,
  layoutOfDraft,
  puzzleFromDraft,
  setDigit,
  setGiven,
  setWall,
  toggleWall,
  type ScanData,
} from '@/tectonic/utils/correction.utils'
import {
  answerNoOnCell,
  checkItems,
  type CheckItem,
  type CheckState,
  closeFocus,
  focusCell,
  focusEdge,
  markChecked,
  moveOn,
  needsCheck,
  NO_CHECKS,
  remainingItems,
  startCheck,
} from '@/tectonic/utils/correctionFlow.utils'
import { applyFix, type Fix, suggestFixes } from '@/tectonic/utils/suggestFix.utils'
import { checkTectonicPlay, type TectonicPlayBlock } from '@/tectonic/utils/play.utils'

type Done = (result: { puzzle: TectonicPuzzle; entries: number[] }) => Promise<TectonicPlayBlock | null> | void

type Options = {
  /**
   * The solver runs for the play gate, the level and Solve. False while the scan transition runs: the solver blocks the thread
   * and the player edits nothing yet. The gate also stays off while an item is in the panel, as the Sudoku gate does.
   */
  gate: boolean
  /** The player plays. Without it, Play stays off. It resolves to the reason when the puzzle cannot start. */
  onDone?: Done | undefined
}

/**
 * What the play button, the solve button and the status line of the summary read. block: why Play is off, or null. canPlay: the
 * gate is open and the parent gave onDone. level: the grade, null while the gate blocks. solution: the solution digits while Solve
 * shows them, until the next edit. startBlock: the reason that onDone gave, until the next edit.
 */
export type TectonicPlay = {
  block: TectonicPlayBlock | null
  level: Level | null
  canPlay: boolean
  canSolve: boolean
  solution: readonly number[] | null
  checking: boolean
  startBlock: TectonicPlayBlock | null
}

export type TectonicCorrection = {
  draft: Draft
  /** The draft with the marks of the confirmed items removed: what the grid rings. */
  shown: Draft
  layout: TectonicLayout
  issues: DraftIssues
  /** No issue: the draft is a valid layout with digits that fit their regions. */
  clean: boolean
  checks: CheckState
  /** True when the latest focus change came from a direct tap on the board. */
  focusFromTap: boolean
  /** The items that the scan was unsure of, in reading order: the progress dots of the check. */
  flow: readonly CheckItem[]
  /** The items that still need a check. */
  remaining: readonly CheckItem[]
  toCheck: number
  play: TectonicPlay
  /** The suggested fix that the panel shows, with the number of the suggestion and how many there are. Null while none shows. */
  fix: { edges: Fix; index: number; total: number } | null
  /** The summary can offer a suggested fix: the walls break a rule, and a few flips mend them. */
  canSuggest: boolean
  actions: {
    selectCell(cell: number): void
    /** A tap on an edge selects it, and a second tap closes it. The Wall and Line buttons set it. */
    selectEdge(edge: number): void
    /** Sets the edge in the panel to a wall (true) or a thin line (false). */
    setWall(thick: boolean): void
    startCheck(): void
    close(): void
    yes(): void
    no(): void
    /** given: the kind of the digit. Without it, the cell keeps its kind. */
    setDigit(digit: number, given?: boolean): void
    setGiven(given: boolean): void
    toggleSolution(): void
    startFix(): void
    nextFix(): void
    applyFix(): void
    closeFix(): void
    play(): void
  }
}

type State = {
  draft: Draft
  checks: CheckState
  focusFromTap: boolean
  /** The draft for which Solve shows the solution. Another draft means an edit, and the solution goes. */
  solutionOf: Draft | null
  startBlock: TectonicPlayBlock | null
  checking: boolean
  /** The suggestion in the panel, or null. */
  fix: number | null
}

/**
 * The state of the Tectonic correction screen: the draft, the check flow of the cells and the edges that the scan is unsure of,
 * the play gate and the solution. It is the Tectonic counterpart of `useCorrectionSession`.
 */
export function useTectonicCorrection(scan: ScanData, { gate, onDone }: Options): TectonicCorrection {
  const [state, setState] = useState<State>(() => ({
    draft: draftFromScan(scan),
    checks: NO_CHECKS,
    focusFromTap: false,
    solutionOf: null,
    startBlock: null,
    checking: false,
    fix: null,
  }))
  const { draft, checks, focusFromTap, solutionOf, startBlock, checking, fix: fixIndex } = state
  // A digit edit keeps the walls, so it must keep the layout: the board rebuilds everything that hangs on it.
  const { rows, cols, edges, thick: walls } = draft
  const layout = useMemo(() => layoutOfDraft({ rows, cols, edges, thick: walls }), [rows, cols, edges, walls])
  const issues = useMemo(() => checkDraft(draft), [draft])
  const clean = issues.bigRegions.length + issues.looseWalls.length + issues.badDigits.length === 0
  const flow = useMemo(() => checkItems(draftFromScan(scan)), [scan])
  const remaining = useMemo(() => remainingItems(draft, checks), [draft, checks])
  const shown = useMemo<Draft>(
    () => ({
      ...draft,
      unsureCells: draft.unsureCells.filter((cell) => !checks.checkedCells.has(cell)),
      unsureEdges: draft.unsureEdges.filter((edge) => !checks.checkedEdges.has(edge)),
    }),
    [draft, checks],
  )

  // The solver runs when the panel shows the summary, never per key and never while the transition clock runs.
  const summary = checks.focus === null
  const check = useMemo(() => {
    if (!gate || !summary || !clean) return null
    const result = puzzleFromDraft(draft)
    return result.ok ? checkTectonicPlay(result.puzzle, result.entries) : null
  }, [gate, summary, clean, draft])
  const start = check?.ok ? check.start : null
  const play: TectonicPlay = {
    block: check !== null && !check.ok ? check.block : null,
    level: start?.level ?? null,
    canPlay: start !== null && onDone !== undefined && !checking,
    canSolve: start !== null,
    solution: start !== null && solutionOf === draft ? start.solution : null,
    checking,
    startBlock,
  }

  // The search runs on the summary only, and only for a draft with an issue. It takes a few milliseconds.
  const suggestions = useMemo(
    () => (gate && summary && !clean ? suggestFixes(draft, checks.checkedEdges) : []),
    [gate, summary, clean, draft, checks.checkedEdges],
  )
  const fix = useMemo(
    () =>
      fixIndex === null || suggestions.length === 0
        ? null
        : {
            edges: suggestions[fixIndex % suggestions.length]!,
            index: fixIndex % suggestions.length,
            total: suggestions.length,
          },
    [fixIndex, suggestions],
  )

  // An edit of the draft ends the solution and the reason of the last Play.
  const edit = useCallback(
    (change: (old: State) => State) => setState((old) => ({ ...change(old), startBlock: null, fix: null })),
    [],
  )
  const answered = useCallback((old: State, draftAfter: Draft, checksAfter: CheckState): State => {
    const item = checksAfter.focus
    if (item === null) return { ...old, draft: draftAfter, checks: checksAfter }
    return {
      ...old,
      draft: draftAfter,
      checks: moveOn(draftAfter, checksAfter, item, needsCheck(old.draft, old.checks, item)),
      focusFromTap: false,
    }
  }, [])

  // The board keeps these through every edit: a new one renders hundreds of cells or wall targets again.
  const selectCell = useCallback(
    (cell: number) =>
      setState((old) => ({ ...old, fix: null, focusFromTap: true, checks: focusCell(old.draft, old.checks, cell) })),
    [],
  )
  const selectEdge = useCallback(
    (edge: number) =>
      setState((old) => ({ ...old, fix: null, focusFromTap: true, checks: focusEdge(old.draft, old.checks, edge) })),
    [],
  )
  const actions = useMemo<TectonicCorrection['actions']>(
    () => ({
      selectCell,
      selectEdge,
      setWall: (thick) =>
        edit((old) => {
          const item = old.checks.focus
          return item?.kind === 'edge' ? { ...old, draft: setWall(old.draft, item.index, thick) } : old
        }),
      startCheck: () =>
        setState((old) => ({ ...old, fix: null, focusFromTap: false, checks: startCheck(old.draft, old.checks) })),
      close: () => setState((old) => ({ ...old, checks: closeFocus(old.checks) })),
      yes: () =>
        setState((old) => {
          const item = old.checks.focus
          if (item === null) return old
          return answered(old, old.draft, markChecked(old.checks, item))
        }),
      // No on a cell opens the pad. No on an edge flips it: the scan was wrong about the wall.
      no: () =>
        edit((old) => {
          const item = old.checks.focus
          if (item === null) return old
          if (item.kind === 'cell') return { ...old, checks: answerNoOnCell(old.checks) }
          return answered(old, toggleWall(old.draft, item.index), old.checks)
        }),
      setDigit: (digit, given) =>
        edit((old) => {
          const item = old.checks.focus
          if (item?.kind !== 'cell') return old
          const set = setDigit(old.draft, item.index, digit)
          return answered(old, given === undefined ? set : setGiven(set, item.index, given), old.checks)
        }),
      setGiven: (given) =>
        edit((old) => {
          const item = old.checks.focus
          return item?.kind === 'cell' ? { ...old, draft: setGiven(old.draft, item.index, given) } : old
        }),
      toggleSolution: () =>
        setState((old) => ({ ...old, solutionOf: old.solutionOf === old.draft ? null : old.draft })),
      startFix: () => setState((old) => ({ ...old, fix: 0 })),
      nextFix: () => setState((old) => ({ ...old, fix: old.fix === null ? 0 : old.fix + 1 })),
      applyFix: () => {
        if (fix !== null) edit((old) => ({ ...old, draft: applyFix(old.draft, fix.edges) }))
      },
      closeFix: () => setState((old) => ({ ...old, fix: null })),
      play: () => {
        const result = puzzleFromDraft(draft)
        if (!clean || !result.ok || checking || onDone === undefined) return
        setState((old) => ({ ...old, checking: true }))
        void Promise.resolve(onDone(result))
          .then((block) => setState((old) => ({ ...old, startBlock: block ?? null })))
          .finally(() => setState((old) => ({ ...old, checking: false })))
      },
    }),
    [selectCell, selectEdge, edit, answered, draft, clean, checking, onDone, fix],
  )

  return {
    draft,
    shown,
    layout,
    issues,
    clean,
    checks,
    focusFromTap,
    flow,
    remaining,
    toCheck: remaining.length,
    play,
    fix,
    canSuggest: suggestions.length > 0,
    actions,
  }
}
