import { TECTONIC_HINT_TECHNIQUE_ID } from '@sudoku/core'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { IntlProvider } from 'react-intl'
import { CATALOGUES } from '@/i18n/messages'
import { tectonicTechniqueIds, techniqueExample } from '@/tectonic/utils/techniques.utils'
import { TechniqueScreen } from './TechniqueScreen'

const hidden = { includeHiddenElements: true }

it('shows the name, the definition, the level and the example grid', () => {
  render(<TechniqueScreen technique="tectonic.technique.hiddenSingle" onBack={jest.fn()} />)
  expect(screen.getByRole('header', { name: 'Hidden single' })).toBeTruthy()
  expect(screen.getByText('A digit that fits in only one cell of an area.')).toBeTruthy()
  expect(screen.getByText('First seen in Easy puzzles.')).toBeTruthy()
  expect(screen.getByTestId('tectonic-learn-example', hidden)).toBeTruthy()
  expect(screen.getAllByTestId(/^tectonic-cell-\d+$/, hidden)).toHaveLength(9)
})

it('shows Example as a section heading', () => {
  render(<TechniqueScreen technique="tectonic.technique.hiddenSingle" onBack={jest.fn()} />)
  expect(screen.getByRole('header', { name: 'Example' })).toBeTruthy()
  expect(screen.getByTestId('decoration-opart-section-rule')).toBeTruthy()
})

it('shows the page in Dutch', () => {
  render(
    <IntlProvider locale="nl-BE" messages={CATALOGUES.nl}>
      <TechniqueScreen technique="tectonic.technique.nakedSubset" onBack={jest.fn()} />
    </IntlProvider>,
  )
  expect(screen.getByRole('header', { name: 'Naakte groep' })).toBeTruthy()
  expect(screen.getByText('Voorbeeld')).toBeTruthy()
})

it.each(tectonicTechniqueIds())('draws the pattern and the target of %s', (id) => {
  render(<TechniqueScreen technique={id} onBack={jest.fn()} />)
  const { game, step } = techniqueExample(id)
  expect(screen.getAllByTestId(/^tectonic-cell-\d+$/, hidden)).toHaveLength(game.layout.rows * game.layout.cols)
  for (const cell of step.pattern) {
    expect(
      screen.queryByTestId(`tectonic-cell-${cell}-hint-pattern`, hidden) ??
        screen.queryByTestId(`tectonic-cell-${cell}-hint-target`, hidden),
    ).toBeTruthy()
  }
  expect(Object.values(TECTONIC_HINT_TECHNIQUE_ID)).toContain(id)
})

it('says so for an unknown technique, and goes back', () => {
  const onBack = jest.fn()
  render(<TechniqueScreen technique={null} onBack={onBack} />)
  expect(screen.getByText('This technique is not in the app.')).toBeTruthy()
  fireEvent.press(screen.getByRole('button', { name: 'Back' }))
  expect(onBack).toHaveBeenCalled()
})
