import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import * as Haptics from 'expo-haptics'
import { AccessibilityInfo } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { UnistylesRuntime } from 'react-native-unistyles'
import { MAX_MISTAKES, planTectonicHint } from '@sudoku/core'
import { NO_PULSE } from '@/constants/pulse.constants'
import { LOST_HOLD_MS } from '@/gameKit/components/GameOverSheet/GameOverSheet.constants'
import { useCellPulse } from '@/hooks/usePulse'
import { sampleSession } from '@/tectonic/sample.testkit'
import { GameSaveContext } from '@/tectonic/hooks/useTectonicSession'
import { GameScreen } from './GameScreen'

jest.mock('@/hooks/usePulse', () => {
  const actual = jest.requireActual<typeof import('@/hooks/usePulse')>('@/hooks/usePulse')
  return { ...actual, useCellPulse: jest.fn(actual.useCellPulse) }
})

const session = sampleSession()
const { layout } = session
const empties = session.givens.flatMap((given, cell) => (given === 0 ? [cell] : []))
const largest = Math.max(...layout.regions.map((cells) => cells.length))

const renderScreen = (extra: { onLearnTechnique?: jest.Mock } = {}) => {
  const props = {
    start: session,
    level: 'medium' as const,
    onBack: jest.fn(),
    onNewPuzzle: jest.fn(),
    onRetry: jest.fn(),
    ...extra,
  }
  render(<GameScreen {...props} />)
  // The board draws the grid after it knows its size.
  fireEvent(screen.getByTestId('tectonic-board'), 'layout', { nativeEvent: { layout: { width: 358, height: 480 } } })
  return props
}

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID))
const wrongDigit = (cell: number) => (session.solution[cell] === 1 ? 2 : 1)
const makeMistake = (cell: number) => {
  press(`tectonic-cell-${cell}`)
  press(`tectonic-key-${wrongDigit(cell)}`)
}

it('names the real level and the size of the game', () => {
  renderScreen()
  expect(screen.getByTestId('tectonic-caption')).toHaveTextContent(`Medium · ${layout.rows} by ${layout.cols}`)
})

it('shows the header, the grid, the tools and the keypad', () => {
  renderScreen()
  expect(screen.getByLabelText('Back to home')).toBeTruthy()
  expect(screen.getByTestId('tectonic-timer')).toBeTruthy()
  expect(screen.getByLabelText('0 of 3 mistakes')).toBeTruthy()
  expect(screen.getAllByTestId(/^tectonic-cell-\d+$/)).toHaveLength(layout.rows * layout.cols)
  expect(screen.getByLabelText('Undo')).toBeTruthy()
  expect(screen.getByLabelText('Erase')).toBeTruthy()
})

it('shows the keys 1 to the largest region size (TF-11)', () => {
  renderScreen()
  expect(screen.getAllByTestId(/^tectonic-key-\d+$/)).toHaveLength(largest)
  expect(screen.getByTestId(`tectonic-key-${largest}`)).toBeTruthy()
  expect(screen.queryByTestId(`tectonic-key-${largest + 1}`)).toBeNull()
})

it('names the region and its size on every cell (TF-87)', () => {
  renderScreen()
  const cell = empties[0]!
  const size = layout.regions[layout.regionOf[cell]!]!.length
  const label = screen.getByTestId(`tectonic-cell-${cell}`).props.accessibilityLabel as string
  expect(label).toContain(`area ${layout.regionOf[cell]! + 1} of ${layout.regions.length}, ${size} cells`)
})

it('draws the tint of the region on each cell (TF-10)', () => {
  renderScreen()
  const colours = new Set(layout.regionOf.map((_region, cell) => StyleOf(`tectonic-cell-${cell}`)))
  // A 5 x 4 grid has more than one region, and touching regions differ, so more than one tint shows.
  expect(colours.size).toBeGreaterThan(1)
})

function StyleOf(testID: string): unknown {
  const style = screen.getByTestId(testID).props.style as { backgroundColor?: string } | { backgroundColor?: string }[]
  return (Array.isArray(style) ? Object.assign({}, ...style) : style).backgroundColor
}

it('places a right digit without a mistake, then undoes it', () => {
  renderScreen()
  const cell = empties[0]!
  press(`tectonic-cell-${cell}`)
  press(`tectonic-key-${session.solution[cell]}`)
  expect(within(screen.getByTestId(`tectonic-cell-${cell}`)).getByText(String(session.solution[cell]))).toBeTruthy()
  expect(screen.getByLabelText('0 of 3 mistakes')).toBeTruthy()
  press('tectonic-tool-undo')
  expect(within(screen.getByTestId(`tectonic-cell-${cell}`)).queryByText(String(session.solution[cell]))).toBeNull()
})

it('counts a wrong digit as a mistake (TF-12), and erase empties the cell', () => {
  renderScreen()
  makeMistake(empties[0]!)
  expect(screen.getByLabelText('1 of 3 mistakes')).toBeTruthy()
  press('tectonic-tool-erase')
  expect(
    within(screen.getByTestId(`tectonic-cell-${empties[0]}`)).queryByText(String(wrongDigit(empties[0]!))),
  ).toBeNull()
})

it('shows the hatch cell fill on both cells of a repeat in a region (TF-15)', () => {
  renderScreen()
  const [first, second] = layout.regions
    .map((cells) => cells.filter((cell) => empties.includes(cell)))
    .find((cells) => cells.length >= 2)!
  for (const cell of [first!, second!]) {
    press(`tectonic-cell-${cell}`)
    press('tectonic-key-1')
  }
  expect(screen.getByTestId(`tectonic-cell-${first}-conflict`)).toBeTruthy()
  expect(screen.getByTestId(`tectonic-cell-${second}-conflict`)).toBeTruthy()
})

// The pause layer is modal for the screen reader, so the queries skip the grid under it unless they ask for hidden elements.
const hidden = { includeHiddenElements: true }

it('pauses with the timer, hides the board, and resumes with a tap (TF-13)', () => {
  renderScreen()
  const given = session.givens.findIndex((digit) => digit !== 0)
  const digit = String(session.givens[given])
  expect(within(screen.getByTestId(`tectonic-cell-${given}`)).getByText(digit)).toBeTruthy()
  press('tectonic-timer')
  expect(screen.getByTestId('tectonic-pause-layer')).toBeTruthy()
  expect(within(screen.getByTestId(`tectonic-cell-${given}`, hidden)).queryByText(digit, hidden)).toBeNull()
  press('tectonic-pause-layer')
  expect(screen.queryByTestId('tectonic-pause-layer')).toBeNull()
  expect(within(screen.getByTestId(`tectonic-cell-${given}`)).getByText(digit)).toBeTruthy()
})

it('shows the game over sheet at the mistake limit and answers its buttons (TF-14)', () => {
  jest.useFakeTimers()
  jest.mocked(useReducedMotion).mockReturnValue(true)
  try {
    const first = renderScreen()
    expect(screen.queryByTestId('tectonic-gameover')).toBeNull()
    empties.slice(0, MAX_MISTAKES).forEach(makeMistake)
    act(() => jest.advanceTimersByTime(LOST_HOLD_MS))
    expect(screen.getByTestId('tectonic-gameover')).toBeTruthy()
    press('tectonic-gameover-home')
    press('tectonic-gameover-retry')
    expect(first.onBack).toHaveBeenCalledTimes(1)
    expect(first.onRetry).toHaveBeenCalledTimes(1)

    const second = renderScreen()
    empties.slice(0, MAX_MISTAKES).forEach(makeMistake)
    act(() => jest.advanceTimersByTime(LOST_HOLD_MS))
    press('tectonic-gameover-new-puzzle')
    expect(second.onNewPuzzle).toHaveBeenCalledTimes(1)
  } finally {
    jest.mocked(useReducedMotion).mockReturnValue(false)
    jest.useRealTimers()
  }
})

it('moves the screen reader focus to the game over sheet', () => {
  jest.useFakeTimers()
  jest.mocked(useReducedMotion).mockReturnValue(true)
  try {
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent')
    renderScreen()
    empties.slice(0, MAX_MISTAKES).forEach(makeMistake)
    act(() => jest.advanceTimersByTime(LOST_HOLD_MS))
    expect(focus).toHaveBeenCalledWith(expect.anything(), 'focus')
  } finally {
    jest.mocked(useReducedMotion).mockReturnValue(false)
    jest.useRealTimers()
  }
})

it('warns at a mistake and gives an error at the mistake that ends the game', () => {
  renderScreen()
  makeMistake(empties[0]!)
  expect(Haptics.notificationAsync).toHaveBeenLastCalledWith(Haptics.NotificationFeedbackType.Warning)
  empties.slice(1, MAX_MISTAKES).forEach(makeMistake)
  expect(Haptics.notificationAsync).toHaveBeenLastCalledWith(Haptics.NotificationFeedbackType.Error)
})

it('calls back from the header', () => {
  const { onBack } = renderScreen()
  press('tectonic-back')
  expect(onBack).toHaveBeenCalledTimes(1)
})

it('turns off the keys above the size of the selected region', () => {
  renderScreen()
  const cell = empties.find((candidate) => layout.regions[layout.regionOf[candidate]!]!.length < largest) ?? empties[0]!
  const size = layout.regions[layout.regionOf[cell]!]!.length
  press(`tectonic-cell-${cell}`)
  for (let digit = 1; digit <= largest; digit++) {
    expect(screen.getByTestId(`tectonic-key-${digit}`).props.accessibilityState.disabled).toBe(digit > size)
  }
})

describe('notes (TF-19, TF-20)', () => {
  const small = empties.find((cell) => layout.regions[layout.regionOf[cell]!]!.length < largest) ?? empties[0]!
  const smallSize = layout.regions[layout.regionOf[small]!]!.length

  it('starts with the notes mode off and no notes (TF-20)', () => {
    renderScreen()
    expect(screen.getByTestId('tectonic-tool-notes').props.accessibilityState.selected).toBe(false)
    expect(screen.queryAllByTestId(/^tectonic-cell-\d+-notes$/)).toHaveLength(0)
    expect(screen.getByLabelText('Enter 1')).toBeTruthy()
  })

  it('writes a note in notes mode, shows it in the cell and the label, and undoes it', () => {
    renderScreen()
    press(`tectonic-cell-${small}`)
    press('tectonic-tool-notes')
    expect(screen.getByTestId('tectonic-tool-notes').props.accessibilityState.selected).toBe(true)
    expect(screen.getByLabelText('Note 1')).toBeTruthy()
    press('tectonic-key-1')
    press('tectonic-key-2')
    const cell = screen.getByTestId(`tectonic-cell-${small}`)
    expect(within(cell).getByTestId('tectonic-note-1')).toBeTruthy()
    expect(within(cell).getByTestId('tectonic-note-2')).toBeTruthy()
    expect(cell.props.accessibilityLabel).toContain('empty, notes 1 2')
    press('tectonic-tool-undo')
    expect(within(cell).queryByTestId('tectonic-note-2')).toBeNull()
    expect(within(cell).getByTestId('tectonic-note-1')).toBeTruthy()
  })

  it('keeps the keys above the region size off in notes mode', () => {
    renderScreen()
    press(`tectonic-cell-${small}`)
    press('tectonic-tool-notes')
    for (let digit = 1; digit <= largest; digit++) {
      expect(screen.getByTestId(`tectonic-key-${digit}`).props.accessibilityState.disabled).toBe(digit > smallSize)
    }
  })

  it('places a digit again after notes mode is off', () => {
    renderScreen()
    press(`tectonic-cell-${small}`)
    press('tectonic-tool-notes')
    press('tectonic-tool-notes')
    press(`tectonic-key-${session.solution[small]}`)
    expect(within(screen.getByTestId(`tectonic-cell-${small}`)).getByText(String(session.solution[small]))).toBeTruthy()
  })
})

describe('assists (TF-21)', () => {
  it('shades the region, the touching cells and the same number of the selected cell', () => {
    renderScreen()
    const cell = session.givens.findIndex(
      (digit, index) => digit !== 0 && session.givens.some((d, i) => i !== index && d === digit),
    )
    press(`tectonic-cell-${cell}`)
    const shaded = screen.getAllByTestId(/^tectonic-cell-\d+-shade$/)
    const region = layout.regions[layout.regionOf[cell]!]!.filter((mate) => mate !== cell)
    for (const mate of region) expect(screen.getByTestId(`tectonic-cell-${mate}-shade`)).toBeTruthy()
    expect(screen.queryByTestId(`tectonic-cell-${cell}-shade`)).toBeNull()
    expect(shaded.length).toBeGreaterThanOrEqual(region.length)
  })

  it('shades nothing before a cell is selected', () => {
    renderScreen()
    expect(screen.queryAllByTestId(/^tectonic-cell-\d+-shade$/)).toHaveLength(0)
  })
})

const fill = (cell: number) => {
  press(`tectonic-cell-${cell}`)
  press(`tectonic-key-${session.solution[cell]}`)
}
const withSolution = (digit: number) => empties.filter((cell) => session.solution[cell] === digit)
const fillRegion = (cells: number[]) =>
  cells.forEach((cell) => {
    press(`tectonic-cell-${cell}`)
    press(`tectonic-key-${session.solution[cell]}`)
  })

describe('the keypad marks complete digits (TF-16)', () => {
  it('marks a digit when all its cells are right, and keeps the other keys on', () => {
    renderScreen()
    // Select a cell of the largest region first: every key is then on, and only completeness can turn one off.
    const digit = session.solution[empties[0]!]!
    expect(screen.getByTestId(`tectonic-key-${digit}`).props.accessibilityState.disabled).toBe(false)
    withSolution(digit).forEach(fill)
    const key = screen.getByTestId(`tectonic-key-${digit}`)
    expect(key.props.accessibilityState.disabled).toBe(true)
    expect(key.props.accessibilityLabel).toContain('all placed')
    const other = digit === 1 ? 2 : 1
    expect(screen.getByTestId(`tectonic-key-${other}`).props.accessibilityLabel).not.toContain('all placed')
  })

  it('does not mark a digit while one of its cells is wrong', () => {
    renderScreen()
    const digit = session.solution[empties[0]!]!
    const [first, ...rest] = withSolution(digit)
    rest.forEach(fill)
    press(`tectonic-cell-${first}`)
    press(`tectonic-key-${digit === 1 ? 2 : 1}`)
    expect(screen.getByTestId(`tectonic-key-${digit}`).props.accessibilityLabel).not.toContain('all placed')
  })

  it('opens the key again after an undo', () => {
    renderScreen()
    const digit = session.solution[empties[0]!]!
    withSolution(digit).forEach(fill)
    press('tectonic-tool-undo')
    expect(screen.getByTestId(`tectonic-key-${digit}`).props.accessibilityLabel).not.toContain('all placed')
  })
})

it('fades a complete key at once with Reduce Motion (TF-16)', () => {
  jest.mocked(useReducedMotion).mockReturnValue(true)
  try {
    renderScreen()
    const digit = session.solution[empties[0]!]!
    withSolution(digit).forEach(fill)
    // The Reanimated mock evaluates useAnimatedStyle during render, before useEffect sets progress.
    press(`tectonic-cell-${empties[0]!}`)
    expect(screen.getByTestId(`tectonic-key-${digit}-fade`)).toHaveStyle({
      opacity: UnistylesRuntime.getTheme().opacity.disabled,
      transform: [{ scale: 1 }],
    })
  } finally {
    jest.mocked(useReducedMotion).mockReturnValue(false)
  }
})

describe('a completed region pulses (TF-17)', () => {
  // The region with the fewest empty cells, so the test types the least.
  const region = layout.regions
    .map((cells) => cells.filter((cell) => empties.includes(cell)))
    .filter((cells) => cells.length > 0)
    .sort((a, b) => a.length - b.length)[0]!

  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false)
  })

  it('pulses every cell of the region at the last right digit, with a haptic', () => {
    const spy = jest.mocked(useCellPulse)
    renderScreen()
    fillRegion(region.slice(0, -1))
    const before = spy.mock.results.at(-1)!.value.delays.get() as readonly number[]
    expect(before.every((d) => d === NO_PULSE)).toBe(true)
    fillRegion(region.slice(-1))
    const after = spy.mock.results.at(-1)!.value.delays.get() as readonly number[]
    const region0 = layout.regionOf[region[0]!]!
    const pulsedCells = after.flatMap((d, cell) => (d === NO_PULSE ? [] : [cell]))
    expect(pulsedCells).toEqual(layout.regions[region0]!)
    expect(Haptics.impactAsync).toHaveBeenCalledWith('medium')
  })

  it('does not pulse a region with a wrong digit', () => {
    const spy = jest.mocked(useCellPulse)
    renderScreen()
    fillRegion(region.slice(0, -1))
    makeMistake(region.at(-1)!)
    const after = spy.mock.results.at(-1)!.value.delays.get() as readonly number[]
    expect(after.every((d) => d === NO_PULSE)).toBe(true)
  })

  it('stays still with Reduce Motion, but keeps the haptic', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
    const spy = jest.mocked(useCellPulse)
    renderScreen()
    await act(async () => {})
    fillRegion(region)
    const after = spy.mock.results.at(-1)!.value.delays.get() as readonly number[]
    expect(after.every((d) => d === NO_PULSE)).toBe(true)
    expect(Haptics.impactAsync).toHaveBeenCalledWith('medium')
  })
})

describe('the hint (TF-24)', () => {
  it('opens the card in place of the tools, steps the rungs and closes', () => {
    renderScreen()
    expect(screen.queryByTestId('tectonic-hint-card')).toBeNull()
    press('tectonic-tool-hint')
    expect(screen.getByTestId('tectonic-hint-card')).toBeTruthy()
    expect(screen.getByTestId('tectonic-hint-rung-1-on')).toBeTruthy()
    const first = screen.getByTestId('tectonic-hint-text').props.children as string
    press('tectonic-hint-more')
    expect(screen.getByTestId('tectonic-hint-rung-2-on')).toBeTruthy()
    expect(screen.getByTestId('tectonic-hint-text').props.children).not.toBe(first)
    press('tectonic-hint-close')
    expect(screen.queryByTestId('tectonic-hint-card')).toBeNull()
  })

  it('offers "Learn more" from rung 2 on, with the namespaced id of the technique', () => {
    const onLearnTechnique = jest.fn()
    renderScreen({ onLearnTechnique })
    press('tectonic-tool-hint')
    expect(screen.queryByTestId('tectonic-hint-learn')).toBeNull()
    press('tectonic-hint-more')
    press('tectonic-hint-learn')
    expect(onLearnTechnique).toHaveBeenCalledWith(expect.stringMatching(/^tectonic\.technique\.[a-zA-Z]+$/))
  })

  it('has no "Learn more" without a handler', () => {
    renderScreen()
    press('tectonic-tool-hint')
    press('tectonic-hint-more')
    expect(screen.queryByTestId('tectonic-hint-learn')).toBeNull()
  })

  it('marks the cells of the hint on the grid', () => {
    renderScreen()
    press('tectonic-tool-hint')
    expect(screen.queryAllByTestId(/^tectonic-cell-\d+-hint-/).length).toBeGreaterThan(0)
  })

  it('places the digit with "Fill it" and keeps the hint count in the saved game (TF-77)', () => {
    const save = jest.fn()
    render(
      <GameSaveContext value={save}>
        <GameScreen start={session} level="medium" onBack={jest.fn()} onNewPuzzle={jest.fn()} onRetry={jest.fn()} />
      </GameSaveContext>,
    )
    fireEvent(screen.getByTestId('tectonic-board'), 'layout', { nativeEvent: { layout: { width: 358, height: 480 } } })
    press('tectonic-tool-hint')
    press('tectonic-hint-answer')
    expect(save).toHaveBeenCalledTimes(1)
    expect(save.mock.calls[0]![0].hintsUsed).toBe(1)
    press('tectonic-hint-fill')
    expect(screen.queryByTestId('tectonic-hint-card')).toBeNull()
    const saved = save.mock.calls.at(-1)![0]
    expect(saved.hintsUsed).toBe(1)
    expect(saved.entries.filter((digit: number) => digit !== 0)).toHaveLength(1)
  })
})

const thuds = () => jest.mocked(Haptics.impactAsync).mock.calls.filter(([style]) => style === 'medium').length

// The card is modal once the game is won, so a cell may be gone before the loop ends.
// The same digit a second time removes it, so a caller skips a cell that is filled.
const win = (filled?: number) =>
  empties.forEach((cell) => cell !== filled && screen.queryByTestId(`tectonic-cell-${cell}`) && fill(cell))
const renderFinish = (finish: Parameters<typeof GameScreen>[0]['finish']) => {
  const props = { onBack: jest.fn(), onNewPuzzle: jest.fn(), onRetry: jest.fn() }
  render(<GameScreen start={session} level="medium" finish={finish} {...props} />)
  fireEvent(screen.getByTestId('tectonic-board'), 'layout', { nativeEvent: { layout: { width: 358, height: 480 } } })
  return props
}

describe('the finish card (TF-18, TF-79)', () => {
  const info = { level: 'medium', source: 'generated', bestBeforeMs: 60_000, streak: 3 } as const
  beforeEach(() => {
    jest.mocked(useReducedMotion).mockReturnValue(true)
  })
  afterEach(() => {
    jest.mocked(useReducedMotion).mockReturnValue(false)
  })
  it('shows nothing while the game is playing', () => {
    renderFinish(info)
    expect(screen.queryByTestId('tectonic-finish')).toBeNull()
  })

  it('shows the real level, the size, the best time and the streak after a win', () => {
    renderFinish(info)
    win()
    expect(screen.getByTestId('tectonic-finish-title')).toHaveTextContent('Solved · Medium')
    expect(screen.getByTestId('tectonic-finish-size')).toHaveTextContent(`${layout.rows} by ${layout.cols}`)
    expect(screen.getByTestId('tectonic-finish-best')).toHaveTextContent(/Best\s*00:00/)
    expect(screen.getByTestId('tectonic-finish-streak')).toHaveTextContent('3 days streak')
    expect(screen.getByTestId('tectonic-card-grid', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getAllByTestId(/^tectonic-card-cell-\d+$/, { includeHiddenElements: true })).toHaveLength(
      layout.rows * layout.cols,
    )
  })

  it('moves the screen reader focus to the card, and succeeds with a thud for a new best', () => {
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent')
    renderFinish(info)
    win()
    expect(focus).toHaveBeenCalledWith(expect.anything(), 'focus')
    expect(Haptics.notificationAsync).toHaveBeenLastCalledWith(Haptics.NotificationFeedbackType.Success)
    expect(Haptics.impactAsync).toHaveBeenLastCalledWith(Haptics.ImpactFeedbackStyle.Medium)
  })

  it('plays the thud only for a new best', () => {
    // The last right digit of a region already plays a medium impact for its pulse, so the two wins are compared.
    renderFinish(info)
    win()
    const newBest = thuds()
    screen.unmount()
    jest.clearAllMocks()
    renderFinish({ ...info, bestBeforeMs: 0 })
    win()
    expect(newBest - thuds()).toBe(1)
  })

  it('says new best when the time beats the best of the level and size', () => {
    renderFinish(info)
    win()
    expect(screen.getByTestId('tectonic-finish-new-best')).toBeTruthy()
  })

  it('never says new best after a hint (TF-77)', () => {
    renderFinish(info)
    press('tectonic-tool-hint')
    press('tectonic-hint-answer')
    press('tectonic-hint-fill')
    const plan = planTectonicHint(session)
    win(plan !== null && plan.kind !== 'mistake' ? plan.answer.cell : undefined)
    expect(screen.getByTestId('tectonic-finish')).toBeTruthy()
    expect(screen.queryByTestId('tectonic-finish-new-best')).toBeNull()
    expect(screen.getByTestId('tectonic-finish-best')).toHaveTextContent(/Best\s*01:00/)
  })

  it('never says new best for a scanned game (TF-53)', () => {
    renderFinish({ ...info, source: 'scanned', bestBeforeMs: null })
    win()
    expect(screen.queryByTestId('tectonic-finish-new-best')).toBeNull()
    expect(screen.getByTestId('tectonic-finish-best')).toHaveTextContent(/Best\s*–/)
  })

  it('shows no card without finish info', () => {
    renderFinish(undefined)
    win()
    expect(screen.queryByTestId('tectonic-finish')).toBeNull()
  })

  it('answers New puzzle and Back to home', () => {
    const { onNewPuzzle, onBack } = renderFinish(info)
    win()
    press('tectonic-finish-home')
    press('tectonic-finish-new-puzzle')
    expect([onNewPuzzle, onBack].map((callback) => callback.mock.calls.length)).toEqual([1, 1])
  })

  it('shows the game over sheet, not the card, at the third mistake', () => {
    jest.useFakeTimers()
    try {
      renderFinish(info)
      empties.slice(0, MAX_MISTAKES).forEach(makeMistake)
      act(() => jest.advanceTimersByTime(LOST_HOLD_MS))
      expect(screen.getByTestId('tectonic-gameover')).toBeTruthy()
      expect(screen.queryByTestId('tectonic-finish')).toBeNull()
    } finally {
      jest.useRealTimers()
    }
  })
})
