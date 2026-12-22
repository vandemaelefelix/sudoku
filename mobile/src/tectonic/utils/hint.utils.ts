import { tectonicHintMessage, TECTONIC_HINT_TECHNIQUE_ID, type TectonicHintTechniqueId } from '@sudoku/core'
import type { MessageId } from '@/i18n/messages'
import type { Formatter } from '@/i18n/utils/intl.utils'
import type { HintCardAction, OpenHint } from './hintSession.utils'
import { techniqueName, tectonicHintText } from './hintText.utils'

/**
 * The cells that an open hint marks, by role. focus: the region to look at. pattern: the cells that justify the step.
 * target: the cells that the answer changes.
 */
export type HintHighlight = { focus: readonly number[]; pattern: readonly number[]; target: readonly number[] }

/** The fill of a hint role over the region tint. The strongest role of a cell wins: target, then pattern, then focus. */
export type HintFill = 'none' | 'focus' | 'pattern' | 'target'

/**
 * The cells that the grid marks for an open hint. The roles grow with the rungs: the region on rung 1, the pattern on
 * rung 2, the target on rung 4. null: nothing to mark.
 */
export function hintHighlight(hint: OpenHint | null): HintHighlight | null {
  if (hint === null) return null
  const { plan, step: index, rung } = hint
  switch (plan.kind) {
    case 'mistake':
      return { focus: [], pattern: [], target: [plan.cell] }
    case 'fallback':
      return { focus: [], pattern: [], target: [plan.answer.cell] }
    case 'steps':
      break
  }
  const step = plan.steps[index]
  if (step === undefined) return null
  const region = step.region === undefined ? [] : plan.layout.regions[step.region]!
  const target =
    step.placements.length > 0
      ? step.placements.map((item) => item.cell)
      : step.technique === 'trialAndError'
        ? step.pattern
        : step.eliminations.map((item) => item.cell)
  // A naked single has no region, so its one cell is all that the text talks about: it gets the strongest fill at once.
  if (region.length === 0) return { focus: [], pattern: rung >= 2 ? step.pattern : [], target: step.pattern }
  // The explanation of a shared neighbour already names the cells that lose the digit.
  const named = rung === 4 || (rung === 3 && step.technique === 'sharedNeighbour')
  return {
    focus: region,
    pattern: rung >= 2 ? step.pattern : [],
    target: named ? target : [],
  }
}

export function hintFillOf(cell: number, highlight: HintHighlight | null): HintFill {
  if (highlight === null) return 'none'
  if (highlight.target.includes(cell)) return 'target'
  if (highlight.pattern.includes(cell)) return 'pattern'
  return highlight.focus.includes(cell) ? 'focus' : 'none'
}

export type HintButton = { action: HintCardAction; label: string }

/**
 * What the hint card shows. rung: the filled rung dots, null for the one card of a mistake or a fallback.
 * stepLabel: "Step 1 of 2", null for a plan of one step. The first button is the main one, the others are text buttons.
 */
export type HintCardView = {
  title: string
  text: string
  rung: number | null
  stepLabel: string | null
  buttons: readonly HintButton[]
  /** The technique of "Learn more", from rung 2 on. Null before the card names it, and for a mistake or a fallback. */
  technique: TectonicHintTechniqueId | null
}

type ButtonId = { action: HintCardAction; label: MessageId }

const FILL: readonly ButtonId[] = [{ action: 'hintFill', label: 'hint.button.fill' }]
const HELP: readonly ButtonId[] = [
  { action: 'hintMore', label: 'hint.button.more' },
  { action: 'hintAnswer', label: 'hint.button.answer' },
]

export function hintCardView(intl: Formatter, hint: OpenHint): HintCardView {
  const { plan, step, rung } = hint
  const label = (buttons: readonly ButtonId[]): HintButton[] =>
    buttons.map((button) => ({ action: button.action, label: intl.formatMessage({ id: button.label }) }))
  const hintTitle = intl.formatMessage({ id: 'hint.title' })
  const text = tectonicHintText(intl, tectonicHintMessage(plan, step, rung))
  switch (plan.kind) {
    case 'mistake':
      return {
        title: hintTitle,
        text,
        rung: null,
        stepLabel: null,
        buttons: label([{ action: 'hintErase', label: 'hint.button.erase' }]),
        technique: null,
      }
    case 'fallback':
      return { title: hintTitle, text, rung: null, stepLabel: null, buttons: label(FILL), technique: null }
    case 'steps':
      break
  }
  const last = step === plan.steps.length - 1
  const technique = plan.steps[step]!.technique
  const id = TECTONIC_HINT_TECHNIQUE_ID[technique]
  let buttons = HELP
  if (rung === 4) buttons = last ? FILL : [{ action: 'hintNext', label: 'hint.button.next' }]
  return {
    title: rung >= 2 ? techniqueName(intl, id) : hintTitle,
    text,
    // Trial and error has the answer rung only, so its card has no rung dots.
    rung: technique === 'trialAndError' ? null : rung,
    stepLabel:
      plan.steps.length > 1
        ? intl.formatMessage({ id: 'hint.step' }, { step: step + 1, total: plan.steps.length })
        : null,
    buttons: label(buttons),
    technique: rung >= 2 ? id : null,
  }
}
