import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { Cell } from './Cell'

const base = {
  cell: 0,
  size: 35,
  digit: 4,
  digitStyle: 'entry' as const,
  notes: '',
  fill: 'plain' as const,
  selected: false,
  shade: 'none' as const,
  hintFill: 'none' as const,
  tint: 0,
  right: 'wall' as const,
  bottom: 'line' as const,
  label: 'row 1 column 1',
  pulse: 0,
  onSelect: jest.fn(),
}

it('renders digits with Android-safe lineHeight and no font padding', () => {
  render(<Cell {...base} />)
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
  render(<Cell {...base} digit={0} notes="25" />)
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
  render(<Cell {...base} size={80} />)
  expect(StyleSheet.flatten(screen.getByText('4').props.style).fontSize).toBe(28)
  render(<Cell {...base} size={80} digit={0} notes="2" />)
  expect(StyleSheet.flatten(screen.getByText('2').props.style).fontSize).toBe(11)
})
