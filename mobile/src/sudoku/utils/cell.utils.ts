import { isWrong, UNITS, valueAt, type Game, type Step } from '@sudoku/core'
import type { CellView, HintFill, Shade } from '@/gameKit/utils/cellView.utils'
import type { Assists } from '@/sudoku/constants/assists.constants'
import { boxOf, columnOf, rowOf } from '@/utils/grid.utils'

/** small: digits at the note size and no notes, for a grid of about 20 pt cells. */
export type DigitSize = 'full' | 'small'

/**
 * The cells that an open hint marks. A Step of the technique solver is a highlight as it is. units: unit indices 0 to 26,
 * the focus units. eliminations: the struck candidates. placements: the target cells.
 */
export type HintHighlight = Pick<Step, 'units' | 'pattern' | 'support' | 'eliminations' | 'placements'>

const HIDDEN: CellView = {
  digit: 0,
  digitStyle: 'entry',
  notes: '',
  fill: 'plain',
  shade: 'none',
  selected: false,
  hintFill: 'none',
  accentDigit: false,
  struckNotes: '',
  ghostDigit: 0,
}

/**
 * The hint fill of a cell. A support digit takes the focus fill too: its accent colour is close to the colour of an entry,
 * so the fill marks it where the colour alone does not. A wrong entry keeps its conflict fill.
 */
function hintFillOf(cell: number, wrong: boolean, highlight: HintHighlight, focus: ReadonlySet<number>): HintFill {
  if (wrong) return 'none'
  if (highlight.placements.some((placement) => placement.cell === cell)) return 'target'
  if (highlight.pattern.includes(cell)) return 'pattern'
  return focus.has(cell) || highlight.support.includes(cell) ? 'focus' : 'none'
}

/**
 * The view of each cell, row by row. A paused game hides the whole board. While a hint highlight is set, the assist
 * shades and the selected cell step back: only the hint roles and the conflict fill show.
 */
export function cellViews(game: Game, assists: Assists, highlight: HintHighlight | null = null): CellView[] {
  if (game.status === 'paused') return game.givens.map(() => HIDDEN)
  const selected = highlight === null ? game.selected : null
  const selectedValue = selected === null ? 0 : valueAt(game, selected)
  // A set, so two focus units that overlap give one tint.
  const focus = new Set(highlight?.units.flatMap((unit) => UNITS[unit] ?? []))
  return game.givens.map((given, cell) => {
    const digit = valueAt(game, cell)
    const wrong = isWrong(game, cell)
    const notes = digit === 0 ? (game.notes[cell] ?? []) : []
    const target = digit === 0 ? (highlight?.placements.find((placement) => placement.cell === cell)?.digit ?? 0) : 0
    let shade: Shade = 'none'
    if (selected !== null) {
      const sameLine = rowOf(cell) === rowOf(selected) || columnOf(cell) === columnOf(selected)
      if (assists.rowColumn && sameLine) shade = 'peer'
      if (assists.box && boxOf(cell) === boxOf(selected)) shade = 'peer'
      if (assists.sameNumbers && selectedValue !== 0 && cell !== selected && digit === selectedValue) shade = 'same'
    }
    return {
      digit,
      digitStyle: given !== 0 ? 'given' : wrong ? 'wrong' : 'entry',
      notes: target === 0 ? notes.join('') : '',
      fill: wrong ? 'conflict' : 'plain',
      // A wrong entry keeps the conflict fill, which covers the shade.
      shade: wrong ? 'none' : shade,
      selected: cell === selected && assists.selectedCell,
      hintFill: highlight === null ? 'none' : hintFillOf(cell, wrong, highlight, focus),
      // A wrong entry keeps its conflict colours, so it never reads as a support digit.
      accentDigit: digit !== 0 && !wrong && (highlight?.support.includes(cell) ?? false),
      struckNotes: notes
        .filter((note) => highlight?.eliminations.some((struck) => struck.cell === cell && struck.digit === note))
        .join(''),
      ghostDigit: target,
    }
  })
}
