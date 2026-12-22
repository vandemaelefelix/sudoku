import type { TectonicHintMessage, TectonicHintPart, TectonicHintValue } from '@sudoku/core'
import type { Formatter } from '@/i18n/utils/intl.utils'
import { capitalised, listOf } from '@/utils/hintText.utils'

// The Tectonic hint text of @sudoku/core comes as message ids with values (ADR-033, point 8). It names no row, column
// or region number: the grid marks what the text talks about (ADR-032, amendment of 2026-12-22).

/** targets: the cells are the ones that the answer changes, which the grid marks strongest. */
function partText(intl: Formatter, part: TectonicHintPart, targets: boolean): string {
  switch (part.kind) {
    case 'cell':
      return targets
        ? intl.formatMessage({ id: 'tectonic.hint.part.targets' }, { count: 1 })
        : intl.formatMessage({ id: 'tectonic.hint.part.cell' })
    case 'cells':
      return intl.formatMessage(
        { id: targets ? 'tectonic.hint.part.targets' : 'tectonic.hint.part.cells' },
        { count: part.cells.length },
      )
    case 'region':
      return intl.formatMessage({ id: 'tectonic.hint.part.region' })
    case 'digits':
      return listOf(intl, part.digits)
  }
}

export function techniqueName(intl: Formatter, id: string): string {
  return intl.formatMessage({ id: `${id}.name` as 'tectonic.technique.nakedSingle.name' })
}

/** The card text of a Tectonic hint message. */
export function tectonicHintText(intl: Formatter, hint: TectonicHintMessage): string {
  const values: Record<string, string | number> = {}
  for (const [name, value] of Object.entries(hint.values) as [string, TectonicHintValue][]) {
    const targets = name === 'targets' || hint.id === 'tectonic.hint.remove'
    values[name] = typeof value === 'number' ? value : partText(intl, value, targets)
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
