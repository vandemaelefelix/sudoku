import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import * as Reanimated from 'react-native-reanimated'
import { HINT_FADE_MS } from '@/gameKit/constants/hint.constants'
import { cobalt } from '@/theme/themes/cobalt'
import { BoardCell } from './BoardCell'

const base = {
  cell: 0,
  cols: 7,
  size: 35,
  digit: 4,
  digitStyle: 'entry' as const,
  notes: '',
  fill: 'plain' as const,
  selected: false,
  shade: 'none' as const,
  hintFill: 'none' as const,
  tint: 0,
  label: 'row 1 column 1',
  shadeOpacity: 0.6,
  testIDPrefix: 'tectonic-cell',
  onSelect: jest.fn(),
}

const colours = cobalt.components.cell
const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style)

it('renders digits with Android-safe lineHeight and no font padding', () => {
  render(<BoardCell {...base} />)
  const digit = StyleSheet.flatten(screen.getByText('4').props.style)
  expect(digit).toMatchObject({
    fontSize: 19,
    lineHeight: 23,
    includeFontPadding: false,
    textAlignVertical: 'center',
    textAlign: 'center',
    paddingHorizontal: 2,
  })
})

it('renders notes with Android-safe lineHeight and no font padding', () => {
  render(<BoardCell {...base} digit={0} notes="25" />)
  const note = StyleSheet.flatten(screen.getByText('2').props.style)
  expect(note).toMatchObject({
    fontSize: 9,
    lineHeight: 11,
    includeFontPadding: false,
    textAlignVertical: 'center',
    textAlign: 'center',
  })
})

it('caps digits and notes at theme scale on large cells', () => {
  render(<BoardCell {...base} size={80} />)
  expect(StyleSheet.flatten(screen.getByText('4').props.style).fontSize).toBe(28)
  render(<BoardCell {...base} size={80} digit={0} notes="2" />)
  expect(StyleSheet.flatten(screen.getByText('2').props.style).fontSize).toBe(11)
})

it('names its parts with the test ID prefix', () => {
  render(<BoardCell {...base} digit={0} notes="3" fill="conflict" shade="peer" selected hintFill="focus" />)
  for (const id of ['tectonic-cell-0', 'tectonic-cell-0-shade', 'tectonic-cell-0-tile', 'tectonic-cell-0-conflict']) {
    expect(screen.getByTestId(id)).toBeTruthy()
  }
  expect(screen.getByTestId('tectonic-cell-0-hint-focus')).toBeTruthy()
  expect(screen.getByTestId('tectonic-note-3')).toBeTruthy()
})

it('uses another prefix for every ID', () => {
  render(<BoardCell {...base} testIDPrefix="cell" digit={0} notes="3" shade="same" />)
  expect(screen.getByTestId('cell-0')).toBeTruthy()
  expect(screen.getByTestId('cell-0-shade')).toBeTruthy()
  expect(screen.getByTestId('note-3')).toBeTruthy()
})

it('reads no theme hook, so a theme switch does not re-render the cells (ADR-015)', () => {
  const unistyles = jest.requireMock<typeof import('react-native-unistyles')>('react-native-unistyles')
  const theming = jest.spyOn(unistyles, 'useUnistyles')
  render(<BoardCell {...base} shade="peer" hintFill="target" digit={0} notes="12" struckNotes="1" ghostDigit={4} />)
  expect(theming).not.toHaveBeenCalled()
  theming.mockRestore()
})

it('selects its cell when tapped', () => {
  const onSelect = jest.fn()
  render(<BoardCell {...base} onSelect={onSelect} />)
  fireEvent.press(screen.getByTestId('tectonic-cell-0'))
  expect(onSelect).toHaveBeenCalledWith(0)
})

describe('the base fill', () => {
  it('uses the region tint', () => {
    render(<BoardCell {...base} tint={2} />)
    expect(styleOf('tectonic-cell-0').backgroundColor).toBe(colours.regionTints[2])
  })

  it('draws no base fill for a tint of -1', () => {
    render(<BoardCell {...base} tint={-1} />)
    expect(styleOf('tectonic-cell-0').backgroundColor).toBeUndefined()
  })

  it('draws the plain fill without a tint', () => {
    const { tint: _none, ...untinted } = base
    render(<BoardCell {...untinted} />)
    expect(styleOf('tectonic-cell-0').backgroundColor).toBe(colours.fill)
  })
})

describe('the shade', () => {
  it('lays the shade over the base with the opacity of the look', () => {
    render(<BoardCell {...base} shade="same" shadeOpacity={1} />)
    expect(styleOf('tectonic-cell-0-shade')).toMatchObject({ backgroundColor: colours.same, opacity: 1 })
  })
})

describe('the optional layers', () => {
  it('mount nothing when they are off: a plain cell has no layer, only the digit', () => {
    render(<BoardCell {...base} />)
    expect(screen.queryAllByTestId(/^tectonic-(cell-0-|note|conflict)/)).toHaveLength(0)
    expect(screen.getByText('4').props.entering).toBeUndefined()
  })

  it('mount nothing in an empty cell', () => {
    render(<BoardCell {...base} digit={0} />)
    expect(screen.queryAllByTestId(/^tectonic-(cell-0-|note|conflict)/)).toHaveLength(0)
    expect(screen.queryByText(/./)).toBeNull()
  })

  it('strike only the struck notes, in the danger tone', () => {
    render(<BoardCell {...base} digit={0} notes="39" struckNotes="3" />)
    expect(styleOf('tectonic-note-strike-3')).toMatchObject({ backgroundColor: colours.hintStrike })
    expect(screen.queryByTestId('tectonic-note-strike-9')).toBeNull()
    expect(screen.getByText('3')).toBeTruthy()
  })

  it('show the ghost digit in an empty cell', () => {
    render(<BoardCell {...base} digit={0} ghostDigit={4} />)
    expect(StyleSheet.flatten(screen.getByText('4').props.style)).toMatchObject({
      color: colours.hintGhost,
      opacity: colours.hintGhostOpacity,
    })
  })

  it('show no ghost digit over a digit', () => {
    render(<BoardCell {...base} digit={7} ghostDigit={4} />)
    expect(screen.queryByText('4')).toBeNull()
  })

  it('draw the accent digit in the accent colour and fade it', () => {
    render(<BoardCell {...base} digit={7} digitStyle="given" accentDigit />)
    const digit = screen.getByText('7')
    expect(StyleSheet.flatten(digit.props.style)).toMatchObject({ color: colours.hintSupport })
    expect(digit.props.entering).toBeDefined()
  })

  it('draw small digits at the note size and no notes or ghost', () => {
    render(<BoardCell {...base} digit={5} digitStyle="given" digitSize="small" />)
    expect(StyleSheet.flatten(screen.getByText('5').props.style).fontSize).toBe(cobalt.type.note.scale)
    render(<BoardCell {...base} cell={1} digit={0} notes="39" ghostDigit={4} digitSize="small" />)
    expect(screen.queryAllByTestId(/^tectonic-note-/)).toHaveLength(0)
    expect(screen.queryByText('4')).toBeNull()
  })

  it('fade each role in and out in HINT_FADE_MS', () => {
    const fadeIn = jest.spyOn(Reanimated.FadeIn, 'duration')
    const fadeOut = jest.spyOn(Reanimated.FadeOut, 'duration')
    jest.isolateModules(() => {
      jest.requireActual<typeof import('./BoardCell.parts')>('./BoardCell.parts')
    })
    expect(fadeIn).toHaveBeenCalledWith(HINT_FADE_MS)
    expect(fadeOut).toHaveBeenCalledWith(HINT_FADE_MS)
  })
})

it('shows the board without a button when it is not interactive', () => {
  const onSelect = jest.fn()
  render(<BoardCell {...base} interactive={false} onSelect={onSelect} />)
  expect(screen.queryByRole('button', { includeHiddenElements: true })).toBeNull()
  fireEvent.press(screen.getByTestId('tectonic-cell-0'))
  expect(onSelect).not.toHaveBeenCalled()
})
