import type { AssistName } from '@/sudoku/constants/assists.constants'
import type { TectonicAssistName } from '@/tectonic/constants/assists.constants'
import type { MessageId } from '@/i18n/messages'

/** The switch rows in the canvas order. label and description: message ids. */
export const ASSIST_ROWS: ReadonlyArray<{ name: AssistName; label: MessageId; description: MessageId }> = [
  { name: 'rowColumn', label: 'settings.assists.rowColumn', description: 'settings.assists.rowColumnText' },
  { name: 'box', label: 'settings.assists.box', description: 'settings.assists.boxText' },
  { name: 'selectedCell', label: 'settings.assists.selectedCell', description: 'settings.assists.selectedCellText' },
  { name: 'sameNumbers', label: 'settings.assists.sameNumbers', description: 'settings.assists.sameNumbersText' },
]

/** The Tectonic switch rows. label and description: message ids. */
export const TECTONIC_ASSIST_ROWS: ReadonlyArray<{
  name: TectonicAssistName
  label: MessageId
  description: MessageId
}> = [
  { name: 'region', label: 'settings.tectonicAssists.region', description: 'settings.tectonicAssists.regionText' },
  {
    name: 'neighbours',
    label: 'settings.tectonicAssists.neighbours',
    description: 'settings.tectonicAssists.neighboursText',
  },
  {
    name: 'sameNumbers',
    label: 'settings.tectonicAssists.sameNumbers',
    description: 'settings.tectonicAssists.sameNumbersText',
  },
]
