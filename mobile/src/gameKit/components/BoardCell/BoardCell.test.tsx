import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import * as Reanimated from 'react-native-reanimated'
import type { SharedValue } from 'react-native-reanimated'
import { NO_PULSE, POP_PEAK_AT, WAVE_PEAK_AT } from '@/constants/pulse.constants'
import { HINT_FADE_MS } from '@/gameKit/constants/hint.constants'
import type { SelectionTile } from '@/gameKit/hooks/useSelectionTile'
import type { Pulse } from '@/hooks/usePulse'
import { pulseLook } from '@/utils/pulse.utils'
import { cobalt, cobaltColour } from '@/theme/themes/cobalt'
import { forest } from '@/theme/themes/forest'
import type { CellReveal } from '@/gameKit/utils/cellView.utils'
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

// A fixed stand-in for a shared value. The Reanimated mock runs each animated style once, at render.
const fixed = <T,>(value: T) => ({ value, get: () => value, set: jest.fn() }) as unknown as SharedValue<T>

/** A tile at a row and a column, 40 points from one cell to the next. Cell 2 is row 0, column 2. */
const tileAt = (row: number, column: number, shown = 1, step = 40): SelectionTile => ({
  row: fixed(row),
  column: fixed(column),
  step: fixed(step),
  shown: fixed(shown),
})

// The Sudoku board uses the prefix `cell`, an opaque shade and no tint.
describe('a Sudoku cell', () => {
  // Forest, not the Cobalt of the Unistyles mock: the strengths must come from the pulse, not from the styles.
  const look = pulseLook(forest)
  const pulseAt = (elapsed: number, delays: readonly number[] = Array(81).fill(NO_PULSE)): Pulse => ({
    delays: fixed(delays),
    elapsed: fixed(elapsed),
    look: fixed(look),
  })
  const inPulse = Array.from({ length: 81 }, (_, cell) => (cell === 2 ? 0 : NO_PULSE))
  const { tint: _tint, ...untinted } = base
  const sudoku = { ...untinted, cell: 2, cols: 9, size: 70, shadeOpacity: 1, testIDPrefix: 'cell', pulse: pulseAt(0) }

  it('draws the conflict fill under the selection tile', () => {
    render(<BoardCell {...sudoku} digit={6} digitStyle="wrong" fill="conflict" selected />)
    expect(screen.getAllByTestId(/^cell-2-(conflict|tile)$/).map((node) => node.props.testID)).toEqual([
      'cell-2-conflict',
      'cell-2-tile',
    ])
  })

  it('draws a wrong entry in the conflict colours', () => {
    render(<BoardCell {...sudoku} digit={6} digitStyle="wrong" fill="conflict" />)
    expect(styleOf('cell-2-conflict')).toMatchObject({ backgroundColor: colours.conflictFill })
    expect(StyleSheet.flatten(screen.getByText('6').props.style)).toMatchObject({ color: colours.conflict })
  })

  it('draws the notes at 11 pt or more, each in its own place of a 3 x 3 set', () => {
    render(<BoardCell {...sudoku} digit={0} notes="39" />)
    expect(StyleSheet.flatten(screen.getByText('3').props.style).fontSize).toBeGreaterThanOrEqual(11)
    expect(screen.getAllByTestId(/^note-slot-/)).toHaveLength(9)
  })

  it('draws the wave in the accent colour at the peak opacity of the theme', () => {
    render(<BoardCell {...sudoku} pulse={pulseAt(look.waveMs * WAVE_PEAK_AT, inPulse)} />)
    const wave = styleOf('cell-2-wave')
    expect(wave.backgroundColor).toBe(cobalt.colors.accent)
    expect(wave.opacity).toBeCloseTo(forest.components.pulse.waveOpacity)
  })

  it('pops the digit to the peak scale of the theme', () => {
    render(<BoardCell {...sudoku} pulse={pulseAt(look.popMs * POP_PEAK_AT, inPulse)} />)
    expect(StyleSheet.flatten(screen.getByText('4').props.style).transform).toEqual([
      { scale: expect.closeTo(forest.components.pulse.popScale) },
    ])
  })

  it('shows no wave and no pop outside a pulse', () => {
    render(<BoardCell {...sudoku} pulse={pulseAt(look.waveMs * WAVE_PEAK_AT)} />)
    expect(styleOf('cell-2-wave').opacity).toBe(0)
    expect(StyleSheet.flatten(screen.getByText('4').props.style).transform).toEqual([{ scale: 1 }])
  })

  it('draws a still cell without a pulse, for a grid outside a game', () => {
    const { pulse: _none, ...still } = sudoku
    render(<BoardCell {...still} />)
    expect(screen.queryByTestId('cell-2-wave')).toBeNull()
    expect(StyleSheet.flatten(screen.getByText('4').props.style).transform).toBeUndefined()
  })

  it('lets a tap through the wave', () => {
    const onSelect = jest.fn()
    render(<BoardCell {...sudoku} pulse={pulseAt(look.waveMs * WAVE_PEAK_AT, inPulse)} onSelect={onSelect} />)
    expect(styleOf('cell-2-wave').pointerEvents).toBe('none')
    fireEvent.press(screen.getByTestId('cell-2'))
    expect(onSelect).toHaveBeenCalledWith(2)
  })

  it('stays a button with full-size digits by default', () => {
    render(<BoardCell {...sudoku} digitStyle="given" />)
    expect(screen.getByRole('button')).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByText('4').props.style).fontSize).toBe(cobalt.type.given.scale)
  })

  it('flashes the mark of the last move', () => {
    render(<BoardCell {...sudoku} markKind="undo" markId={1} />)
    expect(screen.getByTestId('cell-2-flash-undo')).toBeTruthy()
  })

  describe('the selection tile (ADR-026)', () => {
    it('draws its part of the tile in the tile colour, with no border on the cell', () => {
      render(<BoardCell {...sudoku} tile={tileAt(0, 2)} selected />)
      expect(styleOf('cell-2-tile')).toMatchObject({
        backgroundColor: colours.selectedTile,
        opacity: 1,
        transform: [{ translateX: 0 }, { translateY: 0 }],
      })
      expect(styleOf('cell-2').borderWidth).toBeUndefined()
    })

    it('moves the tile by its distance in cell sizes, so a tile on another cell lies outside this one', () => {
      render(<BoardCell {...sudoku} tile={tileAt(1, 4)} />)
      expect(styleOf('cell-2-tile').transform).toEqual([{ translateX: 80 }, { translateY: 40 }])
    })

    it('hides the tile until the grid has its size, so no cell flashes it', () => {
      render(<BoardCell {...sudoku} tile={tileAt(1, 4, 1, 0)} />)
      expect(styleOf('cell-2-tile').opacity).toBe(0)
    })

    it('hides the tile while no cell is selected', () => {
      render(<BoardCell {...sudoku} tile={tileAt(0, 2, 0)} />)
      expect(styleOf('cell-2-tile').opacity).toBe(0)
    })

    it('draws the notes of the selected cell in the note colour of the tile, and keeps the digit colours', () => {
      render(<BoardCell {...sudoku} digit={0} notes="3" selected />)
      expect(StyleSheet.flatten(screen.getByText('3').props.style).color).toBe(colours.selectedNote)
      screen.unmount()
      render(<BoardCell {...sudoku} selected />)
      expect(StyleSheet.flatten(screen.getByText('4').props.style).color).toBe(colours.entry)
    })
  })

  describe('the conflict hatch (ADR-026)', () => {
    it('draws no hatch in Light, where the conflict fill marks the cell', () => {
      render(<BoardCell {...sudoku} digitStyle="wrong" fill="conflict" />)
      expect(screen.queryByTestId('conflict-hatch')).toBeNull()
    })

    it('draws the hatch only in a conflict cell, in Colour', () => {
      const unistyles = jest.requireMock<typeof import('react-native-unistyles')>('react-native-unistyles')
      jest
        .spyOn(unistyles, 'useUnistyles')
        .mockReturnValue({ theme: cobaltColour, rt: unistyles.UnistylesRuntime } as never)
      render(
        <>
          <BoardCell {...sudoku} cell={1} digitStyle="wrong" fill="conflict" />
          <BoardCell {...sudoku} cell={2} fill="plain" />
        </>,
      )
      expect(screen.getAllByTestId('conflict-hatch')).toHaveLength(1)
      jest.restoreAllMocks()
    })
  })

  describe('a display fill (ADR-031)', () => {
    it('crossfades: the old shade stays under the new one, which starts clear', () => {
      const view = render(<BoardCell {...sudoku} interactive={false} shade="none" />)
      view.rerender(<BoardCell {...sudoku} interactive={false} shade="peer" />)
      expect(styleOf('cell-2-shade-under').backgroundColor).toBeUndefined()
      expect(styleOf('cell-2-shade')).toMatchObject({ backgroundColor: colours.peer })
      expect(styleOf('cell-2-shade-fade')).toMatchObject({ opacity: 0 })
    })

    it('takes its colours from the theme hook, not from the cell styles', () => {
      const unistyles = jest.requireMock<typeof import('react-native-unistyles')>('react-native-unistyles')
      const theming = jest.spyOn(unistyles, 'useUnistyles').mockReturnValue({ theme: forest } as never)
      render(<BoardCell {...sudoku} interactive={false} shade="peer" />)
      expect(styleOf('cell-2-shade').backgroundColor).toBe(forest.components.cell.peer)
      theming.mockRestore()
    })
  })

  describe('the hint roles (ADR-032)', () => {
    it.each([
      ['focus', colours.hintFocusFill],
      ['pattern', colours.hintPatternFill],
      ['target', colours.hintTargetFill],
    ] as const)('lays the %s fill over the cell fill, without an outline', (hintFill, colour) => {
      render(<BoardCell {...sudoku} hintFill={hintFill} />)
      const layer = styleOf(`cell-2-hint-${hintFill}`)
      expect(layer).toMatchObject({ backgroundColor: colour, position: 'absolute' })
      expect(layer.borderWidth ?? 0).toBe(0)
      expect(styleOf('cell-2')).toMatchObject({ backgroundColor: colours.fill })
    })

    it('draws no ghost digit in a small cell, as it draws no notes', () => {
      render(<BoardCell {...sudoku} digit={0} ghostDigit={4} digitSize="small" />)
      expect(screen.queryByText('4')).toBeNull()
    })
  })

  describe('the digit fit', () => {
    it('scales digits down for small cells and sets Android-safe text metrics', () => {
      render(<BoardCell {...sudoku} digit={7} size={34} />)
      expect(StyleSheet.flatten(screen.getByText('7').props.style)).toMatchObject({
        fontSize: 19,
        lineHeight: 23,
        includeFontPadding: false,
        textAlignVertical: 'center',
        textAlign: 'center',
        paddingHorizontal: 2,
      })
    })

    it('caps scaled digits at the theme scale on large cells', () => {
      render(<BoardCell {...sudoku} digit={7} size={70} />)
      expect(StyleSheet.flatten(screen.getByText('7').props.style).fontSize).toBe(cobalt.type.entry.scale)
    })

    it('scales notes down for small cells', () => {
      render(<BoardCell {...sudoku} digit={0} notes="3" size={34} />)
      expect(StyleSheet.flatten(screen.getByText('3').props.style)).toMatchObject({ fontSize: 9, lineHeight: 11 })
    })
  })
})

const revealAt = (ring: number): CellReveal => ({
  clock: { value: 0 } as unknown as SharedValue<number>,
  still: false,
  digitAt: () => 1,
  ringAt: () => ring,
})

describe('the check ring', () => {
  it('draws no ring by default', () => {
    render(<BoardCell {...base} />)
    expect(screen.queryByTestId('tectonic-ring-0')).toBeNull()
  })

  it('draws a dashed ring in the warning colour of the theme', () => {
    render(<BoardCell {...base} check="unsure" />)
    expect(styleOf('tectonic-ring-0')).toMatchObject({
      borderColor: cobalt.colors.warning,
      borderStyle: 'dashed',
      borderWidth: cobalt.shape.stroke.dot,
      top: 3,
      left: 3,
    })
  })

  it('turns solid when the cell is open', () => {
    render(<BoardCell {...base} check="open" />)
    expect(styleOf('tectonic-ring-0')).toMatchObject({
      borderStyle: 'solid',
      borderWidth: cobalt.shape.stroke.ring,
    })
  })

  it('takes its inset and the ID prefix of the board', () => {
    render(<BoardCell {...base} check="unsure" ring={{ inset: 2 }} ids={{ ring: 'tectonic-correct-check' }} />)
    expect(styleOf('tectonic-correct-check-0')).toMatchObject({ top: 2, right: 2 })
  })

  it('lies over the digit and lets a tap through', () => {
    const onSelect = jest.fn()
    render(<BoardCell {...base} check="unsure" onSelect={onSelect} />)
    const cell = screen.getByTestId('tectonic-cell-0')
    const kids = cell.children as { props?: { testID?: string } }[]
    const ring = kids.findIndex((child) => child.props?.testID === 'tectonic-ring-0')
    const digit = kids.findIndex((child) => child.props?.testID !== 'tectonic-ring-0')
    expect(ring).toBeGreaterThan(digit)
    expect(styleOf('tectonic-ring-0').pointerEvents).toBe('none')
    fireEvent.press(screen.getByTestId('tectonic-ring-0'))
    expect(onSelect).toHaveBeenCalledWith(0)
  })

  it('takes its opacity from the clock of the reveal', () => {
    render(<BoardCell {...base} check="unsure" reveal={revealAt(0.3)} />)
    expect(styleOf('tectonic-ring-0').opacity).toBeCloseTo(0.3)
  })

  it('shows at full opacity without a reveal', () => {
    render(<BoardCell {...base} check="unsure" />)
    expect(styleOf('tectonic-ring-0').opacity).toBeUndefined()
  })
})

describe('the layers of the correction screen', () => {
  const scan = {
    ...base,
    size: 40,
    cols: 9,
    cell: 3,
    tint: -1,
    digit: 7,
    testIDPrefix: 'correction-cell',
    ids: {
      press: 'correction-press',
      digit: 'correction-cell',
      fill: 'correction-fill',
      solution: 'correction-solution',
      hint: 'correction-hint',
      confidence: 'correction-confidence',
    },
    digitFit: 'scale' as const,
    digitFade: true,
  }

  it('names the press target and the digit apart', () => {
    render(<BoardCell {...scan} />)
    expect(screen.getByTestId('correction-press-3')).toBeTruthy()
    expect(screen.getByTestId('correction-cell-3')).toHaveTextContent('7')
  })

  it('keeps an empty digit text when the cell has no digit', () => {
    render(<BoardCell {...scan} digit={0} />)
    expect(screen.getByTestId('correction-cell-3')).toHaveTextContent('')
  })

  it('scales the digit with the cell, from the type scale of the role', () => {
    render(<BoardCell {...scan} digitStyle="given" />)
    expect(styleOf('correction-cell-3').fontSize).toBeCloseTo((40 * 0.6 * cobalt.type.given.scale) / 23)
    expect(styleOf('correction-cell-3').lineHeight).toBe(40)
  })

  it('keeps the face of the digit in the conflict colour', () => {
    render(<BoardCell {...scan} digitStyle="given" badDigit />)
    expect(styleOf('correction-cell-3')).toMatchObject({
      color: colours.conflict,
      fontWeight: cobalt.type.given.weight,
    })
  })

  it('fills a cell to check with the warning surface', () => {
    render(<BoardCell {...scan} warnFill />)
    expect(styleOf('correction-fill-3')).toMatchObject({ backgroundColor: cobalt.colors.warningSurface })
  })

  it('draws no tile of its own when the board draws it', () => {
    render(<BoardCell {...scan} selected outerTile />)
    expect(screen.queryByTestId('correction-press-3-tile')).toBeNull()
    expect(screen.getByTestId('correction-press-3').props.accessibilityState).toMatchObject({ selected: true })
  })

  it('shows a muted solution digit in an empty cell, in the face of a given', () => {
    render(<BoardCell {...scan} digit={0} solutionDigit={4} />)
    expect(screen.getByTestId('correction-solution-3')).toHaveTextContent('4')
    expect(styleOf('correction-solution-3')).toMatchObject({
      color: cobalt.colors.textMuted,
      fontFamily: cobalt.type.given.family,
    })
  })

  it('draws the solution digit at the size of a digit in the same grid, also in a large cell', () => {
    const large = { ...base, size: 80, digitStyle: 'given' as const }
    const { unmount } = render(<BoardCell {...large} />)
    const digitSize = StyleSheet.flatten(screen.getByText('4').props.style).fontSize
    unmount()
    render(<BoardCell {...large} digit={0} solutionDigit={4} />)
    expect(styleOf('tectonic-cell-0-solution').fontSize).toBe(digitSize)
  })

  it('draws the corner note and the badge', () => {
    render(<BoardCell {...scan} cornerNote="2" badgeTag="P" badgeValue="58" badgeLow />)
    expect(screen.getByTestId('correction-hint-3')).toHaveTextContent('2')
    expect(styleOf('correction-hint-3')).toMatchObject({ color: cobalt.colors.textMuted, position: 'absolute' })
    expect(screen.getByText('P')).toBeTruthy()
    expect(styleOf('correction-confidence-3')).toMatchObject({ color: cobalt.colors.warningText })
  })

  it('draws none of them by default', () => {
    render(<BoardCell {...scan} />)
    expect(screen.queryByTestId('correction-solution-3')).toBeNull()
    expect(screen.queryByTestId('correction-hint-3')).toBeNull()
    expect(screen.queryByTestId('correction-confidence-3')).toBeNull()
    expect(screen.queryByTestId('correction-fill-3')).toBeNull()
  })

  it('is not pressable when disabled, and VoiceOver skips it', () => {
    render(<BoardCell {...scan} disabled />)
    const press = screen.getByTestId('correction-press-3')
    expect(press.props.accessibilityState).toMatchObject({ disabled: true })
    expect(press.props.accessible).toBe(false)
  })

  it('takes its digit opacity from the clock of the reveal', () => {
    const reveal: CellReveal = {
      clock: { value: 0 } as unknown as SharedValue<number>,
      still: false,
      digitAt: (row, col) => (row === 0 && col === 3 ? 0.4 : 1),
      ringAt: () => 1,
    }
    render(<BoardCell {...scan} reveal={reveal} />)
    expect(styleOf('correction-cell-3').opacity).toBeCloseTo(0.4)
    expect(styleOf('correction-cell-3').transform).toEqual([{ translateY: expect.closeTo(0.6 * 3) }])
  })

  it('reads no theme hook', () => {
    const unistyles = jest.requireMock<typeof import('react-native-unistyles')>('react-native-unistyles')
    const theming = jest.spyOn(unistyles, 'useUnistyles')
    render(<BoardCell {...scan} check="unsure" warnFill solutionDigit={0} />)
    expect(theming).not.toHaveBeenCalled()
    theming.mockRestore()
  })
})
