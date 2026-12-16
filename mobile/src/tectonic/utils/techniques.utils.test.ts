import {
  nextTectonicStep,
  TECTONIC_HINT_TECHNIQUE_ID,
  TECTONIC_TECHNIQUE_ORDER,
  tectonicStateFromBoard,
  tectonicValueAt,
} from '@sudoku/core'
import { createAppIntl } from '@/i18n/utils/intl.utils'
import { TECHNIQUE_EXAMPLES } from '@/tectonic/constants/techniqueExamples.constants'
import {
  exampleHighlight,
  exampleSpeech,
  levelLine,
  tectonicTechniqueIds,
  techniqueExample,
  toTectonicTechniqueId,
} from './techniques.utils'

const english = createAppIntl('en')
const dutch = createAppIntl('nl')

it('lists the six techniques with their namespaced ids, easiest first', () => {
  expect(tectonicTechniqueIds()).toEqual(TECTONIC_TECHNIQUE_ORDER.map((id) => TECTONIC_HINT_TECHNIQUE_ID[id]))
  expect(tectonicTechniqueIds()).toHaveLength(6)
  expect(tectonicTechniqueIds()[0]).toBe('tectonic.technique.nakedSingle')
})

it('accepts a route param only when it names one of the six ids', () => {
  expect(toTectonicTechniqueId('tectonic.technique.hiddenSubset')).toBe('tectonic.technique.hiddenSubset')
  expect(toTectonicTechniqueId('hiddenSubset')).toBeNull()
  expect(toTectonicTechniqueId('xWing')).toBeNull()
  expect(toTectonicTechniqueId(undefined)).toBeNull()
})

describe.each(TECTONIC_TECHNIQUE_ORDER)('the example of %s', (technique) => {
  const id = TECTONIC_HINT_TECHNIQUE_ID[technique]

  it('holds the step that the finder of its technique gives for the board', () => {
    const data = TECHNIQUE_EXAMPLES[technique]
    const example = techniqueExample(id)
    const state = tectonicStateFromBoard(example.game.layout, data.board)!
    const others = TECTONIC_TECHNIQUE_ORDER.filter((other) => other !== technique)
    expect(nextTectonicStep(state, others)).toEqual(data.step)
    expect(example.step.technique).toBe(technique)
  })

  it('is a small valid board with a solution', () => {
    const { game } = techniqueExample(id)
    expect(game.layout.rows * game.layout.cols).toBeLessThanOrEqual(16)
    expect(game.givens.some((given) => given === 0)).toBe(true)
  })

  it('marks the pattern, and the target cells of the step', () => {
    const example = techniqueExample(id)
    const highlight = exampleHighlight(example)
    expect(highlight.pattern).toEqual(example.step.pattern)
    const { placements, eliminations, pattern } = example.step
    const cells = (items: readonly { cell: number }[]) => items.map((item) => item.cell)
    // A placement is the target. Trial and error marks its trial cell. Else the cells that lose a digit.
    const target =
      placements.length > 0 ? cells(placements) : technique === 'trialAndError' ? pattern : cells(eliminations)
    expect(highlight.target).toEqual(target)
  })

  it('shows the candidates of the pattern and of the cells that lose a digit as notes', () => {
    const { game, step } = techniqueExample(id)
    const noted = [...step.pattern, ...step.eliminations.map((item) => item.cell)].filter(
      (cell) => tectonicValueAt(game, cell) === 0,
    )
    expect(noted.every((cell) => game.notes[cell]!.length > 0)).toBe(true)
  })

  it('reads in English and in Dutch', () => {
    const example = techniqueExample(id)
    const en = exampleSpeech(english, example)
    const nl = exampleSpeech(dutch, example)
    expect(en).not.toMatch(/tectonic\./)
    expect(nl).not.toMatch(/tectonic\./)
    expect(nl).not.toBe(en)
  })
})

it('gives the level of a technique as a line', () => {
  expect(levelLine(english, 'tectonic.technique.nakedSingle')).toBe('First seen in Easy puzzles.')
  expect(levelLine(english, 'tectonic.technique.trialAndError')).toBe('First seen in Expert puzzles.')
})
