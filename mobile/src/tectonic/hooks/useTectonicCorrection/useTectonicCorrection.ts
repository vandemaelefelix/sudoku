import { useCallback, useMemo, useState } from 'react'
import {
  findTectonicConflicts,
  verifyTectonic,
  type Level,
  type TectonicLayout,
  type TectonicPuzzle,
} from '@sudoku/core'
import { useCorrectionCues } from '@/gameKit/hooks/useCorrectionCues'
import { useSolvedPulse } from '@/gameKit/hooks/useSolvedPulse'
import { useVerify } from '@/gameKit/hooks/useVerify'
import { markedCells } from '@/gameKit/utils/verdict.utils'
import type { Pulse } from '@/hooks/usePulse'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import {
  checkDraft,
  type Draft,
  type DraftIssues,
  draftFromScan,
  layoutOfDraft,
  type PuzzleResult,
  puzzleFromDraft,
  setDigit,
  setGiven,
  setWall,
  type ScanData,
} from '@/tectonic/utils/correction.utils'
import {
  checkItems,
  type CheckItem,
  type CheckState,
  closeFocus,
  focusCell,
  focusEdge,
  moveOn,
  needsCheck,
  NO_CHECKS,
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
  conflictCount: number
  /** Conflicting printed digits plus the cells marked by the full-grid verdict. */
  conflictCells: ReadonlySet<number>
  /** The solution digit of each wrong entry, after Check. */
  hints: Readonly<Record<number, number>>
  /** Set when no cell is empty in review. phase ready: the player has not tapped Check. */
  fullGrid: { phase: 'ready' | 'wrong' | 'clash' | 'solved'; count: number } | null
  solved: boolean
  celebrated: boolean
  pulse: Pulse
  play: TectonicPlay
  /** The suggested fix that the panel shows, with the number of the suggestion and how many there are. Null while none shows. */
  fix: { edges: Fix; index: number; total: number } | null
  /** The summary can offer a suggested fix: the walls break a rule, and a few flips mend them. */
  canSuggest: boolean
  actions: {
    selectCell(cell: number): void
    /** A tap on an edge selects it, and a second tap closes it. The Line and Wall buttons set it. */
    selectEdge(edge: number): void
    /** Sets the edge in the panel to a wall (true) or a thin line (false). On an edge to check, the answer moves on. */
    setWall(thick: boolean): void
    startCheck(): void
    close(): void
    /** 0 is Empty. The digit that the cell reads already confirms the read. given: the kind of the digit. Without it, the cell keeps its kind. */
    setDigit(digit: number, given?: boolean): void
    setGiven(given: boolean): void
    verify(): void
    toggleSolution(): void
    startFix(): void
    nextFix(): void
    applyFix(): void
    closeFix(): void
    play(): void
  }
}

const NO_HINTS: Readonly<Record<number, number>> = {}
const NO_CONFLICTS: ReadonlySet<number> = new Set()
const judgeTectonic = (result: PuzzleResult | null) =>
  result?.ok === true ? verifyTectonic(result.puzzle, result.entries) : null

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
  const { play: haptic } = useHaptics()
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
  const remaining = useMemo(() => checkItems(draft), [draft])
  // The solver runs when the panel shows the summary, never per key and never while the transition clock runs.
  const summary = checks.focus === null
  const givens = useMemo(
    () => draft.digits.map((digit, cell) => (draft.given[cell] ? digit : 0)),
    [draft.digits, draft.given],
  )
  const givenConflicts = useMemo<ReadonlySet<number>>(() => {
    if (!gate) return NO_CONFLICTS
    const marked = new Set<number>()
    for (const conflict of findTectonicConflicts(layout, givens)) {
      if (conflict.kind !== 'outOfRange') {
        for (const cell of conflict.cells) marked.add(cell)
      }
    }
    return marked
  }, [gate, layout, givens])
  const puzzleResult = useMemo(() => (gate && clean ? puzzleFromDraft(draft) : null), [gate, clean, draft])
  const check = useMemo(() => {
    if (!gate || !summary || puzzleResult === null || !puzzleResult.ok) return null
    return checkTectonicPlay(puzzleResult.puzzle, puzzleResult.entries)
  }, [gate, summary, puzzleResult])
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

  // The grid is full with or without a conflict. It does not depend on the open item: the marks stay while the player fixes a wrong
  // cell in the check sheet.
  const full = gate && draft.digits.every((digit) => digit !== 0)
  const { verdict, verify } = useVerify(puzzleResult, full, judgeTectonic)
  const solved = verdict?.status === 'solved'
  const marked = useMemo(() => markedCells(verdict), [verdict])
  const conflictCells = useMemo<ReadonlySet<number>>(
    () => (!gate ? marked : new Set([...marked, ...givenConflicts])),
    [gate, marked, givenConflicts],
  )
  const hints = verdict?.status === 'wrong' ? verdict.hints : NO_HINTS

  // The celebration (pulse and haptic) starts once the sheet is closed, so the player sees it. It then stays on until the verdict
  // changes: opening and closing a cell of a solved grid must not replay it.
  const [celebrated, setCelebrated] = useState(false)
  const celebrate = solved && (celebrated || summary)
  if (celebrate !== celebrated) setCelebrated(celebrate)
  const pulse = useSolvedPulse(celebrated, draft.rows, draft.cols)

  useCorrectionCues({
    timing: { crossFade: false },
    recognised: false,
    failed: false,
    editable: gate,
    selected: checks.focus === null ? null : checks.focus.index,
    ready: start !== null,
    celebrated,
  })

  // The search runs on the summary only, and only for a draft with an issue. It takes a few milliseconds.
  const suggestions = useMemo(
    () => (gate && summary && !clean ? suggestFixes(draft) : []),
    [gate, summary, clean, draft],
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
  const answered = useCallback((old: State, draftAfter: Draft): State => {
    const item = old.checks.focus
    if (item === null) return { ...old, draft: draftAfter }
    const checksAfter = moveOn(draftAfter, item, needsCheck(old.draft, item))
    return { ...old, draft: draftAfter, checks: checksAfter, focusFromTap: false }
  }, [])

  // The board keeps these through every edit: a new one renders hundreds of cells or wall targets again.
  const selectCell = useCallback(
    (cell: number) =>
      setState((old) => ({ ...old, fix: null, focusFromTap: true, checks: focusCell(old.checks, cell) })),
    [],
  )
  const selectEdge = useCallback(
    (edge: number) =>
      setState((old) => ({ ...old, fix: null, focusFromTap: true, checks: focusEdge(old.checks, edge) })),
    [],
  )
  const actions = useMemo<TectonicCorrection['actions']>(
    () => ({
      selectCell,
      selectEdge,
      setWall: (thick) =>
        edit((old) => {
          const item = old.checks.focus
          if (item?.kind !== 'edge') return old
          const draftAfter = setWall(old.draft, item.index, thick)
          // A sure edge stays in the panel: the player chose it.
          return needsCheck(old.draft, item) ? answered(old, draftAfter) : { ...old, draft: draftAfter }
        }),
      startCheck: () =>
        setState((old) => ({ ...old, fix: null, focusFromTap: false, checks: startCheck(old.draft, old.checks) })),
      close: () => setState((old) => ({ ...old, checks: closeFocus(old.checks) })),
      setDigit: (digit, given) => {
        // As the Sudoku pad does, also when the digit confirms the read.
        haptic('tap')
        edit((old) => {
          const item = old.checks.focus
          if (item?.kind !== 'cell') return old
          const set = setDigit(old.draft, item.index, digit)
          return answered(old, given === undefined ? set : setGiven(set, item.index, given))
        })
      },
      setGiven: (given) =>
        edit((old) => {
          const item = old.checks.focus
          return item?.kind === 'cell' ? { ...old, draft: setGiven(old.draft, item.index, given) } : old
        }),
      verify,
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
    [selectCell, selectEdge, edit, answered, haptic, verify, draft, clean, checking, onDone, fix],
  )

  return {
    draft,
    layout,
    issues,
    clean,
    checks,
    focusFromTap,
    flow,
    remaining,
    toCheck: remaining.length,
    conflictCount: gate ? givenConflicts.size : 0,
    conflictCells,
    hints,
    fullGrid: full ? { phase: verdict === null ? 'ready' : verdict.status, count: marked.size } : null,
    solved,
    celebrated,
    pulse,
    play,
    fix,
    canSuggest: suggestions.length > 0,
    actions,
  }
}
