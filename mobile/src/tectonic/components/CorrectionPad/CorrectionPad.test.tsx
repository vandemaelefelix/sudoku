import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { CorrectionPad } from './CorrectionPad'

const setup = (digit = 0) => {
  const onDigit = jest.fn()
  render(<CorrectionPad digit={digit} given onDigit={onDigit} onGiven={jest.fn()} />)
  return onDigit
}

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as Record<string, unknown>

describe('CorrectionPad', () => {
  it('offers the digits 1 to 9 and Empty, whatever the open cell', () => {
    setup()
    for (let key = 1; key <= 9; key++) expect(screen.getByTestId(`tectonic-correct-key-${key}`)).toBeTruthy()
    expect(screen.getByTestId('tectonic-correct-clear')).toBeTruthy()
    expect(screen.queryByTestId('tectonic-correct-key-10')).toBeNull()
  })

  // A fixed width per key made a row of 5 keys overflow a 360 pt screen. Flex keys share the row.
  it('lets the keys share the width of the row: flex and no fixed width', () => {
    setup()
    for (const id of ['tectonic-correct-key-1', 'tectonic-correct-key-5', 'tectonic-correct-clear']) {
      expect(flat(id)).toMatchObject({ flex: 1 })
      expect(flat(id).width).toBeUndefined()
    }
    for (const row of screen.getAllByTestId('tectonic-correct-pad-row')) {
      const style = StyleSheet.flatten(row.props.style) as Record<string, unknown>
      expect(style.width).toBeUndefined()
      expect(style.justifyContent).toBeUndefined()
      expect(row.props.children).toHaveLength(5)
    }
  })

  it('gives every key the same height', () => {
    setup()
    expect(flat('tectonic-correct-key-1').height).toBe(flat('tectonic-correct-clear').height)
  })

  it('sends the key that the player presses', () => {
    const onDigit = setup()
    fireEvent.press(screen.getByTestId('tectonic-correct-key-7'))
    fireEvent.press(screen.getByTestId('tectonic-correct-clear'))
    expect(onDigit.mock.calls).toEqual([[7], [0]])
  })
})
