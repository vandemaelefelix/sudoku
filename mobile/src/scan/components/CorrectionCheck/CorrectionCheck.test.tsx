import { fireEvent, render, screen } from '@testing-library/react-native'
import type { CellLook } from '@/scan/utils/correction.utils'
import { CorrectionCheck } from './CorrectionCheck'

const sure: CellLook = { digit: '5', style: 'given', uncertain: false }
const shaky: CellLook = { digit: '4', style: 'entry', uncertain: true }
const looks = (...overrides: [number, CellLook][]): CellLook[] => {
  const all = Array.from({ length: 81 }, () => sure)
  for (const [cell, look] of overrides) all[cell] = look
  return all
}

const props = () => ({
  cell: 3,
  look: shaky,
  looks: looks([3, shaky], [40, shaky], [70, { ...shaky, uncertain: false }]),
  flow: [3, 40, 70],
  image: undefined,
  hint: null,
  labelKinds: false,
  animate: false,
  onClose: jest.fn(),
  onDigit: jest.fn(),
  onClear: jest.fn(),
  onKind: jest.fn(),
})

describe('CorrectionCheck on a cell to check', () => {
  it('asks for the digit, names the cell and counts the progress', () => {
    render(<CorrectionCheck {...props()} />)
    expect(screen.getByTestId('correction-question')).toHaveTextContent('What is it?')
    expect(screen.getByText('Row 1, column 4')).toBeTruthy()
    expect(screen.getByLabelText('1 of 3 cells checked')).toBeTruthy()
  })

  it('opens on the pad with the read highlighted and the second guess ringed, without Yes and No', () => {
    render(<CorrectionCheck {...props()} hint={9} />)
    expect(screen.getByTestId('correction-key-4').props.accessibilityState).toMatchObject({ selected: true })
    expect(screen.getByTestId('correction-key-9')).toContainElement(screen.getByTestId('correction-hint'))
    expect(screen.queryByTestId('correction-yes')).toBeNull()
    expect(screen.queryByTestId('correction-no')).toBeNull()
  })

  it('highlights Empty for an empty read', () => {
    render(<CorrectionCheck {...props()} look={{ digit: '', style: 'empty', uncertain: true }} />)
    expect(screen.getByTestId('correction-clear').props.accessibilityState).toMatchObject({ selected: true })
  })

  it('sends a digit, Empty and Close', () => {
    const p = props()
    render(<CorrectionCheck {...p} />)
    fireEvent.press(screen.getByTestId('correction-key-2'))
    fireEvent.press(screen.getByTestId('correction-clear'))
    fireEvent.press(screen.getByTestId('correction-close'))
    expect(p.onDigit).toHaveBeenCalledWith(2)
    expect(p.onClear).toHaveBeenCalledTimes(1)
    expect(p.onClose).toHaveBeenCalledTimes(1)
  })

  it('has no progress and no hint for a sure cell', () => {
    render(<CorrectionCheck {...props()} cell={0} look={sure} hint={9} />)
    expect(screen.getByTestId('correction-question')).toHaveTextContent('Change this 5')
    expect(screen.queryByTestId('correction-progress')).toBeNull()
    expect(screen.queryByTestId('correction-hint')).toBeNull()
  })
})

describe('CorrectionCheck with the kind labels', () => {
  it('shows the labels only when asked, and sends the kind', () => {
    const p = props()
    const { rerender } = render(<CorrectionCheck {...p} />)
    expect(screen.queryByTestId('correction-kinds')).toBeNull()
    rerender(<CorrectionCheck {...p} labelKinds />)
    fireEvent.press(screen.getByTestId('correction-kind-given'))
    expect(p.onKind).toHaveBeenCalledWith('given')
  })
})
