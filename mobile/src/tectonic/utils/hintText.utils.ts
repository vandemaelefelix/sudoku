import type { TectonicHintMessage, TectonicHintPart, TectonicHintValue } from '@sudoku/core'
import type { Formatter } from '@/i18n/utils/intl.utils'
import { capitalised, listOf } from '@/utils/hintText.utils'

// The Tectonic hint text of @sudoku/core comes as message ids with values (ADR-033, point 8). The grid is rows x cols,
// so a cell name needs the number of columns.

function cellName(intl: Formatter, cols: number, cell: number): string {
  return intl.formatMessage({ id: 'hint.part.cell' }, { row: Math.floor(cell / cols) + 1, column: (cell % cols) + 1 })
}

function partText(intl: Formatter, cols: number, part: TectonicHintPart): string {
  switch (part.kind) {
    case 'cell':
      return cellName(intl, cols, part.cell)
    case 'cells':
      // Each cell name holds a comma, so a semicolon joins the names.
      return listOf(
        intl,
        part.cells.map((cell) => cellName(intl, cols, cell)),
        'and',
        '; ',
      )
    case 'region':
      return intl.formatMessage({ id: 'tectonic.hint.part.region' }, { region: part.region + 1 })
    case 'digits':
      return listOf(intl, part.digits)
  }
}

export function techniqueName(intl: Formatter, id: string): string {
  return intl.formatMessage({ id: `${id}.name` as 'tectonic.technique.nakedSingle.name' })
}

/** The card text of a Tectonic hint message. cols is the width of the grid. */
export function tectonicHintText(intl: Formatter, cols: number, hint: TectonicHintMessage): string {
  const values: Record<string, string | number> = {}
  for (const [name, value] of Object.entries(hint.values) as [string, TectonicHintValue][]) {
    values[name] = typeof value === 'number' ? value : partText(intl, cols, value)
  }
  if (hint.technique !== undefined) {
    values.name = techniqueName(intl, hint.technique)
    values.definition = intl.formatMessage({
      id: `${hint.technique}.definition` as 'tectonic.technique.nakedSingle.definition',
    })
  }
  return capitalised(intl.formatMessage({ id: hint.id }, values))
}

export function techniqueDefinition(intl: Formatter, id: string): string {
  return intl.formatMessage({ id: `${id}.definition` as 'tectonic.technique.nakedSingle.definition' })
}
