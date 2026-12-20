import {
  computeTectonicCandidates,
  createTectonicGame,
  makeTectonicLayout,
  solveTectonic,
  TECTONIC_HINT_TECHNIQUE_ID,
  TECTONIC_TECHNIQUE_LEVEL,
  TECTONIC_TECHNIQUE_ORDER,
  tectonicHintMessage,
  tectonicRungsOf,
  type TectonicGame,
  type TectonicHintPlan,
  type TectonicHintTechniqueId,
  type TectonicStep,
  type TectonicTechniqueId,
} from '@sudoku/core'
import { LEVEL_LABELS } from '@/constants/level.constants'
import type { Formatter } from '@/i18n/utils/intl.utils'
import { TECHNIQUE_EXAMPLES } from '@/tectonic/constants/techniqueExamples.constants'
import { hintHighlight, type HintHighlight } from './hint.utils'
import { tectonicHintText } from './hintText.utils'

/** The example of a technique page: the board with its notes, and the step that the page teaches. */
export type TechniqueExample = { game: TectonicGame; step: TectonicStep; plan: TectonicHintPlan }

/** The six techniques of the hints, easiest first. */
export function tectonicTechniqueIds(): TectonicHintTechniqueId[] {
  return TECTONIC_TECHNIQUE_ORDER.map((technique) => TECTONIC_HINT_TECHNIQUE_ID[technique])
}

/** A route param as the id of a technique. Null for anything else. */
export function toTectonicTechniqueId(param: string | undefined): TectonicHintTechniqueId | null {
  return tectonicTechniqueIds().find((id) => id === param) ?? null
}

const bareIdOf = (id: TectonicHintTechniqueId): TectonicTechniqueId =>
  TECTONIC_TECHNIQUE_ORDER.find((technique) => TECTONIC_HINT_TECHNIQUE_ID[technique] === id)!

export function levelLine(intl: Formatter, id: TectonicHintTechniqueId): string {
  const level = intl.formatMessage({ id: LEVEL_LABELS[TECTONIC_TECHNIQUE_LEVEL[bareIdOf(id)]] })
  return intl.formatMessage({ id: 'techniques.level' }, { level })
}

/**
 * The example position as a game to draw. The digits are givens. The pattern cells and the cells that lose a digit show
 * their candidates as notes.
 */
export function techniqueExample(id: TectonicHintTechniqueId): TechniqueExample {
  const { rows, cols, regionOf, board, step } = TECHNIQUE_EXAMPLES[bareIdOf(id)]
  const layout = makeTectonicLayout(rows, cols, regionOf)
  const solution = solveTectonic({ layout, givens: board }, 1).solution
  if (!solution) throw new RangeError(`The example of ${id} has no solution`)
  const game = createTectonicGame({ layout, givens: board, solution })
  const candidates = computeTectonicCandidates(layout, board)
  const noted = new Set([...step.pattern, ...step.eliminations.map((item) => item.cell)])
  const notes = board.map((digit, cell) => (digit === 0 && noted.has(cell) ? candidates[cell]! : []))
  const answer = step.placements[0] ?? step.eliminations[0]!
  return { game: { ...game, notes }, step, plan: { kind: 'steps', layout, steps: [step], answer } }
}

/** The cells that the example marks: the region and the pattern, and the cells of the answer. */
export function exampleHighlight({ plan }: TechniqueExample): HintHighlight {
  return hintHighlight({ plan, step: 0, rung: 4 })!
}

/**
 * What VoiceOver reads for the example board: the why and the answer of its step. Trial and error has the answer only.
 */
export function exampleSpeech(intl: Formatter, { game, plan }: TechniqueExample): string {
  return tectonicRungsOf(plan, 0)
    .filter((rung) => rung >= 3)
    .map((rung) => tectonicHintText(intl, game.layout.cols, tectonicHintMessage(plan, 0, rung)))
    .join(' ')
}
