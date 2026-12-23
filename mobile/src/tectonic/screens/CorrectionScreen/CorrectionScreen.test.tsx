import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import type { SharedValue } from 'react-native-reanimated'
import { cobalt } from '@/theme/themes/cobalt'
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
// edge 2 (uncertain) and edge 6. The cell 5 is marked for a check. The givens have one solution: 1 3 1 / 2 4 2.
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
    givens: [1, 3, 1, 2, 0, 0],
    check: [5],
  }
}

// The edge targets mount one tick after the cells (CorrectionGrid), so the helper waits for them.
async function open(onDone: jest.Mock = jest.fn(), onBack = jest.fn(), data: ScanData = scan()) {
  render(<CorrectionScreen scan={data} onBack={onBack} onDone={onDone} />)
  await screen.findByTestId('tectonic-correct-edge-0')
  return { onDone, onBack }
}

const press = (id: string) => fireEvent.press(screen.getByTestId(id))
const text = (id: string) => screen.getByTestId(id).props.children
// A tap on an edge selects it. The Wall and Line buttons set it. A second tap on the edge closes the panel.
const setEdge = (k: number, thick: boolean) => {
  press(`tectonic-correct-edge-${k}`)
  press(thick ? 'tectonic-correct-wall' : 'tectonic-correct-line')
  press(`tectonic-correct-edge-${k}`)
}
// The scan is unsure of edge 2: the other button flips it and moves on. Close takes the panel back to the summary.
const flipUnsureEdge2 = () => {
  press('tectonic-correct-edge-2')
  press('tectonic-correct-line')
  press('correction-close')
}

it('shows the scanned digits and marks the unsure cell and edge', async () => {
  await open()
  expect(screen.getByLabelText(/Row 1, column 1, area 1 of 2, 4 cells, given 1/)).toBeTruthy()
  expect(screen.getByTestId('tectonic-correct-check-5')).toBeTruthy()
  expect(screen.getByTestId('tectonic-correct-edge-2').props.accessibilityHint).toBe('The scan is not sure of this one')
})

const height = () => StyleSheet.flatten(screen.getByTestId('correction-answers').props.style).minHeight

describe('the summary', () => {
  it('counts the cells and the edges to check, and opens Play with the level', async () => {
    const { onDone } = await open()
    expect(screen.getByText('2 items to check')).toBeTruthy()
    expect(text('correction-level')).toBeTruthy()
    await act(async () => fireEvent.press(screen.getByTestId('play')))
    const { puzzle, entries } = onDone.mock.calls[0]![0]
    expect(puzzle.givens).toEqual([1, 3, 1, 2, 0, 0])
    expect(entries).toEqual([0, 0, 0, 0, 0, 0])
  })

  it('blocks Play for a wall that splits nothing, and says why', async () => {
    await open()
    setEdge(6, false)
    expect(screen.getByText(/does not close off an area/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Play this puzzle' }).props.accessibilityState?.disabled).toBe(true)
    setEdge(6, true)
    await waitFor(() => expect(screen.queryByText(/does not close off an area/)).toBeNull())
  })

  it('says why the play gate blocks Play', async () => {
    await open()
    // One region: the two 1s of the givens share it.
    setEdge(6, false)
    flipUnsureEdge2()
    expect(await screen.findByText(/Two equal digits/)).toBeTruthy()
  })

  it('flags a digit that no longer fits after walls cut its region down', async () => {
    await open()
    // The cell 1 holds the digit 3. Walls on edges 0 and 3 make it a region of one cell.
    setEdge(0, true)
    setEdge(3, true)
    expect(screen.getByText(/higher than the size/)).toBeTruthy()
  })

  it('takes a digit above the size of its region, and flags it', async () => {
    await open()
    // The cell 2 is in the region of 2 cells. The pad offers every digit up to 9 at all times.
    press('tectonic-cell-2')
    press('correction-key-9')
    expect(screen.getByText(/higher than the size/)).toBeTruthy()
  })

  it('flags a region of more than 9 cells', async () => {
    const edges = Array.from({ length: 9 }, (_x, c) => ({ r: 0, c, down: false, thick: false, confidence: 1 }))
    render(
      <CorrectionScreen scan={{ rows: 1, cols: 10, edges, uncertain: [] }} onBack={jest.fn()} onDone={jest.fn()} />,
    )
    await screen.findByTestId('tectonic-correct-edge-0')
    expect(screen.getByText(/more than 9 cells/)).toBeTruthy()
  })

  it('says why the puzzle cannot start, until the next edit', async () => {
    const answers: ((block: 'none') => void)[] = []
    await open(jest.fn(() => new Promise<'none'>((resolve) => answers.push(resolve))))
    fireEvent.press(screen.getByTestId('play'))
    fireEvent.press(screen.getByTestId('play'))
    expect(screen.getByRole('button', { name: 'Play this puzzle' }).props.accessibilityState?.disabled).toBe(true)
    await act(async () => answers[0]!('none'))
    expect(screen.getByText(/no solution/)).toBeTruthy()
    setEdge(0, true)
    await waitFor(() => expect(screen.queryByText(/no solution/)).toBeNull())
  })

  it('shows the solution in the empty cells, and hides it again', async () => {
    await open()
    press('solve')
    expect(screen.getByTestId('tectonic-cell-4-solution').props.children).toBe(4)
    expect(screen.getByTestId('tectonic-cell-5-solution').props.children).toBe(2)
    press('solve')
    await waitFor(() => expect(screen.queryByTestId('tectonic-cell-4-solution')).toBeNull())
  })
})

describe('the check', () => {
  it('asks about the wall with the read highlighted, and keeps it on a tap on that button', async () => {
    await open()
    press('start-check')
    expect(text('correction-question')).toBe('Is this line thin or thick?')
    expect(screen.getByTestId('tectonic-correct-wall').props.accessibilityState).toMatchObject({ selected: true })
    // The grid highlights the edge in the panel with the accent.
    expect(StyleSheet.flatten(screen.getByTestId('tectonic-correct-edge-2').props.style)).toMatchObject({
      backgroundColor: cobalt.colors.accent,
    })
    press('tectonic-correct-wall')
    expect(text('correction-question')).toBe('What is it?')
    expect(screen.getByTestId('correction-progress')).toBeTruthy()
  })

  it('flips the wall on the other button and moves on', async () => {
    await open()
    press('start-check')
    press('tectonic-correct-line')
    expect(screen.getByRole('button', { name: /Thin line right of row 1, column 2/ })).toBeTruthy()
    expect(text('correction-question')).toBe('What is it?')
  })

  it('opens the pad for a cell with Empty highlighted, offers the digits up to 9, and ends with the summary', async () => {
    const { onDone } = await open()
    press('start-check')
    press('tectonic-correct-wall')
    expect(screen.getByTestId('correction-clear').props.accessibilityState).toMatchObject({ selected: true })
    // The pad offers the digits up to 9, whatever the size of the region.
    expect(screen.getByTestId('correction-key-9')).toBeTruthy()
    expect(screen.queryByTestId('correction-key-10')).toBeNull()
    press('correction-key-2')
    expect(screen.getByText('Ready to play')).toBeTruthy()
    await act(async () => fireEvent.press(screen.getByTestId('play')))
    // A digit in a cell without one is a given, as in the Sudoku check.
    expect(onDone.mock.calls[0]![0].puzzle.givens[5]).toBe(2)
  })

  it('gives the wall question the height of the pad, with a larger crop', async () => {
    await open(jest.fn(), jest.fn(), { ...scan(), paper: { data: new Uint8Array(12 * 8 * 4), width: 12, height: 8 } })
    press('start-check')
    const wall = height()
    expect(shown().width).toBeGreaterThan(96)
    press('tectonic-correct-wall')
    expect(height()).toBe(wall)
  })

  it('opens a sure cell on the pad, and a second tap closes it', async () => {
    await open()
    press('tectonic-cell-4')
    expect(screen.getByTestId('correction-pad')).toBeTruthy()
    press('tectonic-cell-4')
    expect(screen.queryByTestId('correction-check')).toBeNull()
  })

  it('empties a cell, and sets the kind of a digit', async () => {
    const { onDone } = await open()
    press('tectonic-cell-1')
    press('correction-clear')
    expect(screen.queryByText('3')).toBeNull()
    press('tectonic-cell-1')
    press('correction-key-3')
    press('tectonic-cell-4')
    press('tectonic-correct-kind-mine')
    press('correction-key-4')
    await act(async () => fireEvent.press(screen.getByTestId('play')))
    const { puzzle, entries } = onDone.mock.calls[0]![0]
    expect(puzzle.givens).toEqual([1, 3, 1, 2, 0, 0])
    expect(entries[4]).toBe(4)
  })

  it('changes only the kind of a digit on Mine, and keeps the pad open', async () => {
    const { onDone } = await open()
    press('tectonic-cell-4')
    press('correction-key-4')
    press('tectonic-cell-4')
    press('tectonic-correct-kind-given')
    expect(screen.getByTestId('correction-pad')).toBeTruthy()
    press('tectonic-correct-kind-mine')
    expect(screen.getByTestId('correction-pad')).toBeTruthy()
    press('correction-close')
    await act(async () => fireEvent.press(screen.getByTestId('play')))
    const { puzzle, entries } = onDone.mock.calls[0]![0]
    expect(puzzle.givens[4]).toBe(0)
    expect(entries[4]).toBe(4)
  })

  it('closes the check with the close button', async () => {
    await open()
    press('start-check')
    press('correction-close')
    expect(screen.queryByTestId('correction-check')).toBeNull()
    expect(screen.getByText('2 items to check')).toBeTruthy()
  })
})

const shown = () =>
  screen.getByTestId('skia-image').props as {
    x: SharedValue<number>
    y: SharedValue<number>
    width: number
    height: number
  }

describe('the crop of the paper', () => {
  // 2 x 3 cells of 4 px each, the form that the scanner makes (RGBA).
  const paper = { data: new Uint8Array(12 * 8 * 4), width: 12, height: 8 }
  it('shows the paper around the edge that is asked about, then the cell', async () => {
    await open(jest.fn(), jest.fn(), { ...scan(), paper })
    press('start-check')
    // The edge right of the cell (row 1, column 2): a window of 2 cells centred on it, so the crop starts half a cell above the grid.
    expect(within(screen.getByTestId('paper-crop')).getByLabelText('Thick line right of row 1, column 2')).toBeTruthy()
    // The edge has the large crop of 104 pt.
    expect(shown()).toMatchObject({ width: 156, height: 104 })
    expect(shown().x.get()).toBe(-52)
    expect(shown().y.get()).toBe(26)
    press('tectonic-correct-wall')
    // The cell 5 (row 2, column 3): one cell fills the frame.
    expect(within(screen.getByTestId('paper-crop')).getByLabelText('The scanned cell at row 2, column 3')).toBeTruthy()
    expect(shown()).toMatchObject({ width: 192, height: 128 })
    expect(shown().x.get()).toBe(-128)
    expect(shown().y.get()).toBe(-64)
  })

  it('makes no image before the first check', async () => {
    await open(jest.fn(), jest.fn(), { ...scan(), paper })
    expect(screen.queryByTestId('skia-image')).toBeNull()
  })

  it('shows no crop for a board without paper, as after a fix by hand', async () => {
    await open()
    press('start-check')
    expect(screen.queryByTestId('paper-crop')).toBeNull()
    expect(text('correction-question')).toBe('Is this line thin or thick?')
  })
})

describe('the suggested fix', () => {
  it('offers no fix for a good layout', async () => {
    await open()
    expect(screen.queryByTestId('suggest-fix')).toBeNull()
  })

  it('shows the weakest edge, highlights it, and applies it', async () => {
    await open()
    // A line at the edge 6 leaves the wall of the edge 2 with the same region on both sides.
    setEdge(6, false)
    expect(screen.getByText(/does not close off an area/)).toBeTruthy()
    press('suggest-fix')
    expect(text('tectonic-fix-title')).toBe('1 line looks wrong')
    expect(screen.getByText(/Suggestion 1 of/)).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('tectonic-correct-edge-2').props.style)).toMatchObject({
      backgroundColor: cobalt.colors.accent,
    })
    press('tectonic-fix-apply')
    expect(screen.queryByTestId('tectonic-fix')).toBeNull()
    expect(screen.queryByText(/does not close off an area/)).toBeNull()
    expect(screen.queryByTestId('suggest-fix')).toBeNull()
  })

  it('cycles to the next suggestion and closes', async () => {
    await open()
    setEdge(6, false)
    press('suggest-fix')
    const first = text('tectonic-fix-title')
    press('tectonic-fix-next')
    expect(screen.getByText(/Suggestion 2 of/)).toBeTruthy()
    expect(first).toBeTruthy()
    press('tectonic-fix-close')
    expect(screen.queryByTestId('tectonic-fix')).toBeNull()
    expect(screen.getByTestId('suggest-fix')).toBeTruthy()
  })
})

describe('selecting an edge', () => {
  it('selects the edge on a tap and changes nothing', async () => {
    await open()
    press('tectonic-correct-edge-0')
    expect(StyleSheet.flatten(screen.getByTestId('tectonic-correct-edge-0').props.style)).toMatchObject({
      backgroundColor: cobalt.colors.accent,
    })
    expect(text('correction-question')).toBe('Is this line thin or thick?')
    expect(screen.getByRole('button', { name: 'Thin line right of row 1, column 1' })).toBeTruthy()
  })

  it('shows the state of the edge on the buttons, and sets it with a button', async () => {
    await open()
    press('tectonic-correct-edge-6')
    expect(screen.getByTestId('tectonic-correct-wall').props.accessibilityState).toMatchObject({ selected: true })
    expect(screen.getByTestId('tectonic-correct-line').props.accessibilityState).toMatchObject({ selected: false })
    press('tectonic-correct-line')
    expect(screen.getByTestId('tectonic-correct-line').props.accessibilityState).toMatchObject({ selected: true })
    // The edge stays selected, and a button that is already on does nothing more.
    press('tectonic-correct-line')
    expect(screen.getByRole('button', { name: 'Thin line right of row 2, column 2' })).toBeTruthy()
    press('tectonic-correct-wall')
    expect(screen.getByRole('button', { name: 'Thick line right of row 2, column 2' })).toBeTruthy()
  })

  it('closes on a second tap on the edge, on the close button, and on a tap on a cell', async () => {
    await open()
    press('tectonic-correct-edge-0')
    press('tectonic-correct-edge-0')
    expect(screen.queryByTestId('correction-check')).toBeNull()
    press('tectonic-correct-edge-0')
    press('correction-close')
    expect(screen.queryByTestId('correction-check')).toBeNull()
    press('tectonic-correct-edge-0')
    press('tectonic-cell-4')
    expect(screen.queryByTestId('tectonic-correct-wall')).toBeNull()
    expect(screen.getByTestId('correction-pad')).toBeTruthy()
    press('tectonic-correct-edge-0')
    expect(screen.queryByTestId('correction-pad')).toBeNull()
    expect(screen.getByTestId('tectonic-correct-wall')).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('tectonic-cell-4').props.style)).not.toMatchObject({
      backgroundColor: cobalt.colors.accent,
    })
  })

  it('moves on from an edge that the scan is unsure of', async () => {
    await open()
    press('tectonic-correct-edge-2')
    press('tectonic-correct-wall')
    expect(text('correction-question')).toBe('What is it?')
  })
})

it('goes back with Retake', async () => {
  const { onBack } = await open()
  press('retake')
  expect(onBack).toHaveBeenCalled()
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
}

describe('with the reveal of the scan transition', () => {
  it('shows the digits, and keeps the screen out of reach until the transition ends', async () => {
    render(<CorrectionScreen scan={scan()} onBack={jest.fn()} onDone={jest.fn()} reveal={halfway} />)
    await screen.findByTestId('tectonic-correct-edge-0')
    expect(screen.getByTestId('tectonic-correct-screen').props.pointerEvents).toBe('none')
    // The digits sit in a layer of their own: the 1 of the cells 0 and 2, the 2 of the cell 3 and the 3 of the cell 1.
    expect(screen.getAllByText('1')).toHaveLength(2)
    expect(screen.getByText('3')).toBeTruthy()
  })

  it('does not run the solver while the transition runs', async () => {
    render(<CorrectionScreen scan={scan()} onBack={jest.fn()} onDone={jest.fn()} reveal={halfway} />)
    await screen.findByTestId('tectonic-correct-edge-0')
    expect(screen.queryByText('Ready to play')).toBeNull()
    expect(screen.getByRole('button', { name: 'Play this puzzle' }).props.accessibilityState?.disabled).toBe(true)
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
    await screen.findByTestId('tectonic-correct-edge-0')
    expect(onBoardReady).toHaveBeenCalledTimes(1)
  })

  it('draws the tints in a layer under the walls, and keeps them in the review', async () => {
    render(<CorrectionScreen scan={scan()} onBack={jest.fn()} onDone={jest.fn()} reveal={halfway} />)
    await screen.findByTestId('tectonic-correct-edge-0')
    expect(screen.getByTestId('tectonic-correct-tints')).toBeTruthy()
  })

  it('takes touches again in the review, when there is no reveal', async () => {
    await open()
    expect(screen.getByTestId('tectonic-correct-screen').props.pointerEvents).toBe('auto')
  })
})

it('draws the lines of the board', async () => {
  await open()
  expect(screen.getByTestId('tectonic-board-lines')).toBeTruthy()
})

describe('CorrectionShell', () => {
  it('shows the bar and no panel, no grid and no spinner', () => {
    render(<CorrectionShell reveal={halfway} onBack={jest.fn()} />)
    expect(screen.getByTestId('retake')).toBeTruthy()
    expect(screen.queryByTestId('correction-panel')).toBeNull()
    expect(screen.queryByTestId('tectonic-correct-grid')).toBeNull()
  })
})

describe('the dev menu', () => {
  const dev = { confidence: 0.87, attempts: ['["locked outline",1]'], timings: ['rgb 40 ms'], warnings: ['thin walls'] }
  const withDev = async () => {
    render(<CorrectionScreen scan={scan()} onBack={jest.fn()} onDone={jest.fn()} dev={dev} />)
    await screen.findByTestId('tectonic-correct-edge-0')
  }

  it('opens from the wrench and shows the read, the warnings and the weakest edges', async () => {
    await withDev()
    press('dev-open')
    expect(screen.getByTestId('dev-menu')).toBeTruthy()
    expect(screen.getByText('confidence 87')).toBeTruthy()
    expect(screen.getByText('rgb 40 ms')).toBeTruthy()
    expect(screen.getByText('thin walls')).toBeTruthy()
    expect(screen.getByText('edge 2: 10')).toBeTruthy()
    // No threshold slider, no cell tags and no Save: the scan keeps no such data.
    expect(screen.queryByTestId('save')).toBeNull()
    press('dev-close')
    // The menu stays until it has moved down.
    await act(async () => undefined)
    expect(screen.queryByTestId('dev-menu')).toBeNull()
  })

  it('shows the confidence of each edge on the board when the switch is on', async () => {
    await withDev()
    expect(screen.queryByTestId('tectonic-correct-edge-confidence-2')).toBeNull()
    press('dev-open')
    press('switch-Show confidence')
    expect(screen.getByTestId('tectonic-correct-edge-confidence-2').props.children).toBe(10)
  })

  it('has no wrench without scan data', async () => {
    await open()
    expect(screen.queryByTestId('dev-open')).toBeNull()
  })

  it('has no wrench during the transition', async () => {
    render(<CorrectionScreen scan={scan()} onBack={jest.fn()} onDone={jest.fn()} dev={dev} reveal={halfway} />)
    await screen.findByTestId('tectonic-correct-edge-0')
    expect(screen.queryByTestId('dev-open')).toBeNull()
  })
})

describe('board zoom rule', () => {
  it('gives a small 2 x 3 scan no zoom hint', async () => {
    await open()
    expect(screen.queryByTestId('tectonic-correct-zoom-hint')).toBeNull()
  })

  it('wraps a 20 x 20 scan in ZoomableBoard', async () => {
    const rows = 20
    const cols = 20
    const edges = []
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (c < cols - 1) edges.push(edge(r, c, false, false))
        if (r < rows - 1) edges.push(edge(r, c, true, false))
      }
    }
    const large: ScanData = { rows, cols, edges, uncertain: [] }
    render(<CorrectionScreen scan={large} onBack={jest.fn()} onDone={jest.fn()} />)
    expect(await screen.findByTestId('tectonic-correct-zoom')).toBeTruthy()
  })
})

const fullScan = (over: Partial<ScanData> = {}): ScanData => ({
  ...scan(),
  uncertain: [],
  check: [],
  givens: [1, 3, 1, 2, 0, 0],
  entries: [0, 0, 0, 0, 4, 2],
  ...over,
})

describe('full grid check', () => {
  it('shows Grid is full and Check the grid, then Solved with Scan another and Home', async () => {
    const onScanAnother = jest.fn()
    const onHome = jest.fn()
    render(
      <CorrectionScreen
        scan={fullScan()}
        onBack={jest.fn()}
        onDone={jest.fn()}
        onScanAnother={onScanAnother}
        onHome={onHome}
      />,
    )
    await screen.findByTestId('tectonic-correct-edge-0')
    expect(screen.getByText('Grid is full')).toBeTruthy()
    expect(screen.queryByTestId('play')).toBeNull()
    expect(screen.queryByTestId('solve')).toBeNull()
    press('verify')
    expect(screen.getByText('Solved')).toBeTruthy()
    press('scan-another')
    press('home')
    expect(onScanAnother).toHaveBeenCalledTimes(1)
    expect(onHome).toHaveBeenCalledTimes(1)
  })

  it('marks wrong entries with conflict fill and the solution digit in the corner', async () => {
    await open(jest.fn(), jest.fn(), fullScan({ entries: [0, 0, 0, 0, 1, 2] }))
    expect(screen.getByText('Grid is full')).toBeTruthy()
    press('verify')
    expect(screen.getByText('1 cell differs')).toBeTruthy()
    expect(screen.getByTestId('tectonic-cell-4-conflict')).toBeTruthy()
    expect(screen.getByTestId('tectonic-cell-4-hint').props.children).toBe('4')
    press('tectonic-cell-4')
    press('correction-key-4')
    expect(screen.getByText('Solved')).toBeTruthy()
  })

  it('marks clash cells and counts them when the givens have no unique solution', async () => {
    await open(jest.fn(), jest.fn(), fullScan({ givens: [0, 0, 0, 0, 0, 0], entries: [1, 3, 1, 2, 1, 2] }))
    press('verify')
    expect(screen.getByText(/cells? clash/)).toBeTruthy()
    expect(screen.getByTestId('tectonic-cell-4-conflict')).toBeTruthy()
  })

  it('disables Check the grid while two printed digits conflict', async () => {
    await open(jest.fn(), jest.fn(), fullScan({ givens: [1, 3, 1, 2, 1, 2], entries: [0, 0, 0, 0, 0, 0] }))
    expect(screen.getByText(/givens clash/)).toBeTruthy()
    expect(screen.getByTestId('verify').props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('disables Check the grid while the walls make an invalid layout', async () => {
    await open(jest.fn(), jest.fn(), fullScan())
    setEdge(6, false)
    expect(screen.getByText(/does not close off an area/)).toBeTruthy()
    expect(screen.getByTestId('verify').props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('brings Play and Solve back when an edit empties a cell', async () => {
    await open(jest.fn(), jest.fn(), fullScan())
    press('verify')
    expect(screen.getByText('Solved')).toBeTruthy()
    press('tectonic-cell-4')
    press('correction-clear')
    expect(screen.getByTestId('play')).toBeTruthy()
    expect(screen.getByTestId('solve')).toBeTruthy()
  })
})
