export type CellFill = 'plain' | 'conflict'

/** The shade of a cell: a peer of the selected cell, or a cell with the same number. */
export type Shade = 'none' | 'peer' | 'same'

export type DigitStyle = 'given' | 'entry' | 'wrong'

export type HintFill = 'none' | 'focus' | 'pattern' | 'target'

/**
 * What one cell looks like. The engine of a game fills it. It names looks, not rules. digit 0: no digit.
 * tint: the index into the region tints of the theme. -1 draws no base fill (the correction board draws it in a layer
 * of its own). undefined draws the plain fill.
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
}

/**
 * How a whole board looks. shadeOpacity: the opacity of the shade layers, 1 is opaque. digitSize 'small': digits at the note
 * size and no notes. display: the board takes no tap, and the fills cross-fade when they change (ADR-031).
 */
export type BoardLook = {
  shadeOpacity: number
  digitSize?: 'full' | 'small'
  display?: boolean
}

/** The test IDs of the parts of a cell that are not named by the cell: `tectonic-cell` gives `tectonic-note` and `tectonic-conflict-hatch`. */
export function cellTestIDs(prefix: string): { note: string; hatch: string } {
  return { note: prefix.replace(/cell$/, 'note'), hatch: prefix.replace(/cell$/, 'conflict-hatch') }
}
