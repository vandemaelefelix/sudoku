import type { TectonicLayout } from '@sudoku/core'
import type { Formatter } from '@/i18n/utils/intl.utils'
import type { CellView } from './cell.utils'

/** The screen reader label of a cell. It names the region and its size (TF-87), for example "Row 2, column 3, region 4 of 9, 5 cells, empty". */
export function cellLabel(
  intl: Formatter,
  layout: TectonicLayout,
  cell: number,
  view: Pick<CellView, 'digit' | 'digitStyle' | 'notes'>,
): string {
  const region = layout.regionOf[cell]!
  const place = intl.formatMessage(
    { id: 'tectonic.cell.place' },
    {
      row: Math.floor(cell / layout.cols) + 1,
      column: (cell % layout.cols) + 1,
      region: region + 1,
      regions: layout.regions.length,
      size: layout.regions[region]!.length,
    },
  )
  if (view.digit === 0 && view.notes !== '') {
    return intl.formatMessage({ id: 'cell.notes' }, { place, notes: [...view.notes].join(' ') })
  }
  if (view.digit === 0) return intl.formatMessage({ id: 'cell.empty' }, { place })
  const id = view.digitStyle === 'given' ? 'cell.given' : view.digitStyle === 'wrong' ? 'cell.wrong' : 'cell.entry'
  return intl.formatMessage({ id }, { place, digit: view.digit })
}
