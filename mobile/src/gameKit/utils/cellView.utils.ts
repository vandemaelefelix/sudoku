import type { SharedValue } from 'react-native-reanimated'

export type CellFill = 'plain' | 'conflict'

/** The shade of a cell: a peer of the selected cell, or a cell with the same number. */
export type Shade = 'none' | 'peer' | 'same'

export type DigitStyle = 'given' | 'entry' | 'wrong'

export type HintFill = 'none' | 'focus' | 'pattern' | 'target'

/**
 * What one cell looks like. The engine of a game fills it. It names looks, not rules. digit 0: no digit.
 * tint: the index into the region tints of the theme. -1 draws no base fill (the correction board draws it in a layer
 * of its own). undefined draws the plain fill.
 * check: a dashed ring over the cell. 'unsure': the scan doubts the cell. 'open': the same cell is open in the panel, so the ring
 * is solid. The ring only shows on the correction screens.
 * badDigit: the digit takes the conflict colour and keeps its own face. warnFill: the warning surface under the digit.
 * solutionDigit: a muted digit in an empty cell, 0 for none. cornerNote: a small note in the top right corner. badgeTag, badgeValue and
 * badgeLow: a tag in the top left and a value in the bottom right, for a dev overlay (low: the warning text colour).
 * The extras are off when they are missing: struckNotes (the note digits to strike, for example "35"), ghostDigit (a faint
 * digit in an empty cell, 0 for none) and accentDigit (the digit in the accent colour).
 */
export type CellView = {
  digit: number
  digitStyle: DigitStyle
  /** The note digits in order, for example "35". */
  notes: string
  fill: CellFill
  shade: Shade
  selected: boolean
  hintFill: HintFill
  tint?: number | undefined
  struckNotes?: string | undefined
  ghostDigit?: number | undefined
  accentDigit?: boolean | undefined
  check?: 'none' | 'unsure' | 'open' | undefined
  badDigit?: boolean | undefined
  warnFill?: boolean | undefined
  solutionDigit?: number | undefined
  cornerNote?: string | undefined
  badgeTag?: string | undefined
  badgeValue?: string | undefined
  badgeLow?: boolean | undefined
}

/**
 * How a whole board looks. shadeOpacity: the opacity of the shade layers, 1 is opaque. digitSize 'small': digits at the note
 * size and no notes.
 * ring: the inset of the check ring in points, and its corner radius (default: the small radius of the theme).
 * digitFit 'scale': the digit grows with the cell and has no cap, as on the correction screen. digitFade: a digit that changes fades
 * in and rises. outerTile: the board draws the tile of the open cell itself, so the cells draw none.
 * display: the board takes no tap, and the fills cross-fade when they change (ADR-031).
 */
export type BoardLook = {
  shadeOpacity: number
  digitSize?: 'full' | 'small'
  display?: boolean
  ring?: { inset: number; radius?: number }
  digitFit?: 'fit' | 'scale'
  digitFade?: boolean
  outerTile?: boolean
  /** The hint target takes the fill of a selection and a ring: a hint fill is too close to a region tint. */
  strongTarget?: boolean
}

/** The test IDs of the parts of a cell that are not named by the cell: `tectonic-cell` gives `tectonic-note` and `tectonic-conflict-hatch`. */
export function cellTestIDs(prefix: string): { note: string; hatch: string; ring: string } {
  return {
    note: prefix.replace(/cell$/, 'note'),
    hatch: prefix.replace(/cell$/, 'conflict-hatch'),
    ring: prefix.replace(/cell$/, 'ring'),
  }
}

/**
 * How the scan transition reveals the cells of a board. Every member reads the transition clock on the UI thread. Values are 0..1.
 * Reanimated follows the shared values in a plain object, not in a function, so the clock and the results time sit in the object.
 * resultsAt is missing when the transition has no results gate. still: nothing moves, so a digit does not rise.
 */
export type CellReveal = {
  clock: SharedValue<number>
  resultsAt?: SharedValue<number> | undefined
  still: boolean
  /** The opacity of the digit of a cell. */
  digitAt(row: number, col: number): number
  /** The opacity of the check rings. */
  ringAt(): number
}

/** The ID of a part of a cell is `<prefix>-<cell>`. A board sets another prefix for a part to keep the ID of its tests. */
export type PartIDs = Partial<
  Record<'press' | 'digit' | 'ring' | 'fill' | 'wave' | 'solution' | 'hint' | 'confidence', string>
>
