import type { MessageId } from '@/i18n/messages'
import type { TectonicPlayBlock } from '@/tectonic/utils/play.utils'

/** The panel line for each play block. */
export const BLOCK_TEXT: Readonly<Record<TectonicPlayBlock, MessageId>> = {
  conflict: 'tectonic.block.conflict',
  full: 'tectonic.block.full',
  none: 'tectonic.block.none',
  several: 'tectonic.block.several',
}

/** The panel line for each issue of the draft. Only the first issue shows: the player fixes them one by one. */
export const ISSUE_TEXT = {
  big: 'tectonic.correct.issue.big',
  loose: 'tectonic.correct.issue.loose',
  digit: 'tectonic.correct.issue.digit',
} as const satisfies Record<string, MessageId>
