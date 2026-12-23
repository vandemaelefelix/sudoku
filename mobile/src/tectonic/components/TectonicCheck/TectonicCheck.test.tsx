import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { draftFromScan } from '@/tectonic/utils/correction.utils'
import { TectonicCheck } from './TectonicCheck'

const mockMounts = jest.fn()

jest.mock('@/gameKit/components/DigitPad', () => ({
  DigitPad: () => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react')
    useEffect(() => mockMounts(), [])
    return null
  },
}))

const draft = draftFromScan({
  rows: 1,
  cols: 3,
  edges: [
    { r: 0, c: 0, down: false, thick: false, confidence: 1 },
    { r: 0, c: 1, down: false, thick: true, confidence: 1 },
  ],
  uncertain: [],
  givens: [1, 0, 0],
  check: [],
})

const check = (kind: 'cell' | 'edge', index: number) => (
  <TectonicCheck
    draft={draft}
    checks={{ focus: { kind, index } }}
    flow={[]}
    image={undefined}
    animate={false}
    onClose={jest.fn()}
    onDigit={jest.fn()}
    onGiven={jest.fn()}
    onWall={jest.fn()}
  />
)

it('keeps the digit pad from cell to cell', () => {
  const { rerender } = render(check('cell', 0))
  rerender(check('cell', 1))
  expect(mockMounts).toHaveBeenCalledTimes(1)
})

const strokeOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style).height

it('asks about any line with a thin and a thick button, each with a stroke sample', () => {
  render(check('edge', 1))
  expect(screen.getByTestId('correction-question')).toHaveTextContent('Is this line thin or thick?')
  expect(screen.getByRole('button', { name: 'Thin' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Thick' })).toBeTruthy()
  expect(strokeOf('stroke-thick')).toBeGreaterThan(strokeOf('stroke-thin') as number)
})

it('names the place of the line without saying that it is thick or thin', () => {
  render(check('edge', 0))
  expect(screen.getByText(/^Line (right of|below) row \d+, column \d+$/)).toBeTruthy()
  expect(screen.queryByText(/(Thick|Thin) line (right of|below)/)).toBeNull()
})

const tapThick = (timestamp: number) =>
  fireEvent.press(screen.getByTestId('tectonic-correct-wall'), { nativeEvent: { timestamp } })

it('ignores the second tap of a double tap, which lands on the next line', () => {
  const onWall = jest.fn()
  const edge = (index: number) => (
    <TectonicCheck
      draft={draft}
      checks={{ focus: { kind: 'edge', index } }}
      flow={[]}
      image={undefined}
      animate={false}
      onClose={jest.fn()}
      onDigit={jest.fn()}
      onGiven={jest.fn()}
      onWall={onWall}
    />
  )
  const { rerender } = render(edge(0))
  tapThick(1000)
  rerender(edge(1))
  tapThick(1150)
  expect(onWall).toHaveBeenCalledTimes(1)
  tapThick(1600)
  expect(onWall).toHaveBeenCalledTimes(2)
})
