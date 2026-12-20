import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { SharedValue } from 'react-native-reanimated'
import type { ScanData } from '@/tectonic/utils/correction.utils'
import type { Reveal } from '@/tectonic/utils/reveal.utils'
import { CorrectionScreen, CorrectionShell } from './CorrectionScreen'

const edge = (r: number, c: number, down: boolean, thick: boolean, confidence = 1) => ({
  r,
  c,
  down,
  thick,
  confidence,
})

// A synthetic scan of 2 x 3 cells. Left region: the cells 0, 1, 3, 4. Right region: the cells 2 and 5. The wall between them is
// edge 2 (uncertain) and edge 6. The cell 5 is marked for a check.
function scan(): ScanData {
  return {
    rows: 2,
    cols: 3,
    edges: [
      edge(0, 0, false, false),
      edge(0, 0, true, false),
      edge(0, 1, false, true, 0.1),
      edge(0, 1, true, false),
      edge(0, 2, true, false),
      edge(1, 0, false, false),
      edge(1, 1, false, true),
    ],
    uncertain: [2],
    givens: [1, 0, 0, 0, 0, 0],
    entries: [0, 2, 0, 0, 0, 1],
    check: [5],
  }
}

// The edge targets mount one tick after the cells (CorrectionGrid), so the helper waits for them.
async function open(onDone = jest.fn(), onBack = jest.fn()) {
  render(<CorrectionScreen scan={scan()} onBack={onBack} onDone={onDone} />)
  fireEvent(screen.getByTestId('tectonic-correct-board'), 'layout', {
    nativeEvent: { layout: { width: 358, height: 400 } },
  })
  await screen.findByTestId('tectonic-correct-edge-0')
  return { onDone, onBack }
}

it('shows the scanned digits and marks the uncertain cell and edge', async () => {
  await open()
  expect(screen.getByLabelText(/Row 1, column 1, region 1 of 2, 4 cells, given 1/)).toBeTruthy()
  expect(screen.getByTestId('tectonic-correct-check-5')).toBeTruthy()
  expect(screen.getByTestId('tectonic-correct-edge-2').props.accessibilityHint).toBe('The scan is not sure of this one')
})

it('edits a digit and turns it into a given', async () => {
  const { onDone } = await open()
  fireEvent.press(screen.getByTestId('tectonic-cell-1'))
  fireEvent.press(screen.getByTestId('tectonic-correct-key-4'))
  fireEvent.press(screen.getByTestId('tectonic-correct-kind-given'))
  await act(async () => fireEvent.press(screen.getByTestId('tectonic-correct-continue')))
  const { puzzle, entries } = onDone.mock.calls[0]![0]
  expect(puzzle.givens).toEqual([1, 4, 0, 0, 0, 0])
  expect(entries).toEqual([0, 0, 0, 0, 0, 1])
})

it('offers only the digits up to the size of the region, and empties a cell', async () => {
  const { onDone } = await open()
  fireEvent.press(screen.getByTestId('tectonic-cell-2'))
  expect(screen.queryByTestId('tectonic-correct-key-3')).toBeNull()
  expect(screen.getByTestId('tectonic-correct-key-2')).toBeTruthy()
  fireEvent.press(screen.getByTestId('tectonic-cell-5'))
  fireEvent.press(screen.getByTestId('tectonic-correct-clear'))
  await act(async () => fireEvent.press(screen.getByTestId('tectonic-correct-continue')))
  expect(onDone.mock.calls[0]![0].entries).toEqual([0, 2, 0, 0, 0, 0])
})

it('removes a wall: the regions join, and the wall that is left is flagged and blocks Continue', async () => {
  const { onDone } = await open()
  fireEvent.press(screen.getByTestId('tectonic-correct-edge-2'))
  expect(screen.getByTestId('tectonic-correct-loose')).toBeTruthy()
  expect(screen.getByTestId('tectonic-correct-edge-2').props.accessibilityHint).toBeUndefined()
  await act(async () => fireEvent.press(screen.getByTestId('tectonic-correct-continue')))
  expect(onDone).not.toHaveBeenCalled()
  fireEvent.press(screen.getByTestId('tectonic-correct-edge-6'))
  expect(screen.queryByTestId('tectonic-correct-loose')).toBeNull()
  await act(async () => fireEvent.press(screen.getByTestId('tectonic-correct-continue')))
  expect(onDone.mock.calls[0]![0].puzzle.layout.regions).toEqual([[0, 1, 2, 3, 4, 5]])
})

it('flags a digit that no longer fits after walls cut its region down', async () => {
  const { onDone } = await open()
  // The cell 1 holds the digit 2. Walls on edges 0 and 3 make it a region of one cell.
  fireEvent.press(screen.getByTestId('tectonic-correct-edge-0'))
  fireEvent.press(screen.getByTestId('tectonic-correct-edge-3'))
  expect(screen.getByTestId('tectonic-correct-digit')).toBeTruthy()
  await act(async () => fireEvent.press(screen.getByTestId('tectonic-correct-continue')))
  expect(onDone).not.toHaveBeenCalled()
})

it('flags a region of more than 9 cells', async () => {
  const edges = Array.from({ length: 9 }, (_x, c) => ({ r: 0, c, down: false, thick: false, confidence: 1 }))
  render(<CorrectionScreen scan={{ rows: 1, cols: 10, edges, uncertain: [] }} onBack={jest.fn()} onDone={jest.fn()} />)
  expect(screen.getByTestId('tectonic-correct-big')).toBeTruthy()
})

it('goes back', async () => {
  const { onBack } = await open()
  fireEvent.press(screen.getByRole('button', { name: 'Back' }))
  expect(onBack).toHaveBeenCalled()
})

it('shows the busy state while the gate checks, then the reason it gives', async () => {
  const answers: ((block: 'none') => void)[] = []
  const { onDone } = await open(jest.fn(() => new Promise<'none'>((resolve) => answers.push(resolve))))
  fireEvent.press(screen.getByTestId('tectonic-correct-continue'))
  expect(screen.getByText('Checking the puzzle')).toBeTruthy()
  fireEvent.press(screen.getByTestId('tectonic-correct-continue'))
  expect(onDone).toHaveBeenCalledTimes(1)
  await act(async () => answers[0]!('none'))
  expect(screen.getByTestId('tectonic-correct-block-none')).toBeTruthy()
  expect(screen.getByText('Continue')).toBeTruthy()
})

// The reveal of the scan transition: each member reads the clock on the UI thread. Here they are plain functions.
const halfway: Reveal = {
  clock: { value: 0.9 } as unknown as SharedValue<number>,
  resultsAt: { value: 0.7 } as unknown as SharedValue<number>,
  still: false,
  curves: { titleAt: () => 1, panelAt: () => 0.75, shiftOf: () => 0, resultsGateReached: () => true },
  digitAt: () => 0.5,
  wallsAt: () => 0.5,
  tintAt: () => 0.25,
  ringAt: () => 0.25,
  titleAt: () => 1,
  buttonAt: () => 0.75,
}

describe('with the reveal of the scan transition', () => {
  it('shows the digits, and keeps the screen out of reach until the transition ends', async () => {
    const onBoardReady = jest.fn()
    render(
      <CorrectionScreen
        scan={scan()}
        onBack={jest.fn()}
        onDone={jest.fn()}
        reveal={halfway}
        onBoardReady={onBoardReady}
      />,
    )
    fireEvent(screen.getByTestId('tectonic-correct-board'), 'layout', {
      nativeEvent: { layout: { width: 358, height: 400 } },
    })
    await screen.findByTestId('tectonic-correct-edge-0')
    expect(screen.getByTestId('tectonic-correct-screen').props.pointerEvents).toBe('none')
    // The digits sit in a layer of their own: the 1 of the cells 0 and 5, and the 2 of the cell 1.
    expect(screen.getAllByText('1')).toHaveLength(2)
    expect(screen.getByText('2')).toBeTruthy()
  })

  it('tells once that the board has mounted, after the cells and the edge targets', async () => {
    const onBoardReady = jest.fn()
    render(
      <CorrectionScreen
        scan={scan()}
        onBack={jest.fn()}
        onDone={jest.fn()}
        reveal={halfway}
        onBoardReady={onBoardReady}
      />,
    )
    expect(onBoardReady).not.toHaveBeenCalled()
    fireEvent(screen.getByTestId('tectonic-correct-board'), 'layout', {
      nativeEvent: { layout: { width: 358, height: 400 } },
    })
    await screen.findByTestId('tectonic-correct-edge-0')
    expect(onBoardReady).toHaveBeenCalledTimes(1)
  })

  it('draws the tints in a layer under the walls, and keeps them in the review', async () => {
    render(<CorrectionScreen scan={scan()} onBack={jest.fn()} onDone={jest.fn()} reveal={halfway} />)
    fireEvent(screen.getByTestId('tectonic-correct-board'), 'layout', {
      nativeEvent: { layout: { width: 358, height: 400 } },
    })
    await screen.findByTestId('tectonic-correct-edge-0')
    expect(screen.getByTestId('tectonic-correct-tints')).toBeTruthy()
  })

  it('takes touches again in the review, when there is no reveal', async () => {
    await open()
    expect(screen.getByTestId('tectonic-correct-screen').props.pointerEvents).toBe('auto')
  })
})

it('reports the place of the board space to the scan transition', async () => {
  const onBoardSpace = jest.fn()
  render(<CorrectionScreen scan={scan()} onBack={jest.fn()} onDone={jest.fn()} onBoardSpace={onBoardSpace} />)
  const layout = { x: 20, y: 120, width: 358, height: 400 }
  fireEvent(screen.getByTestId('tectonic-correct-board'), 'layout', { nativeEvent: { layout } })
  await screen.findByTestId('tectonic-correct-edge-0')
  expect(onBoardSpace).toHaveBeenCalledWith(layout)
  expect(screen.getByTestId('tectonic-board-lines')).toBeTruthy()
})

describe('CorrectionShell', () => {
  it('shows the header, the help text and a disabled continue button, and no spinner', () => {
    render(<CorrectionShell reveal={halfway} onBack={jest.fn()} />)
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy()
    expect(screen.getByText(/Tap a cell/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Continue' }).props.accessibilityState?.disabled).toBe(true)
    expect(screen.queryByTestId('tectonic-correct-grid')).toBeNull()
  })
})
