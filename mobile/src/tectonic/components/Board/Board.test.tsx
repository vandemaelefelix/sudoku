import { fireEvent, render, screen } from '@testing-library/react-native'
import type { TectonicLayout } from '@sudoku/core'
import { GameProvider } from '@/tectonic/components/GameProvider'
import { I18nProvider } from '@/i18n/components/I18nProvider'
import { sampleSession } from '@/tectonic/sample.testkit'
import { Board } from './Board'

function makeLayout(rows: number, cols: number): TectonicLayout {
  const regionOf = Array.from({ length: rows * cols }, (_v, i) => Math.floor(i / 4))
  const regions: number[][] = []
  for (let i = 0; i < regionOf.length; i++) {
    const r = regionOf[i]!
    if (regions[r] === undefined) regions[r] = []
    regions[r]!.push(i)
  }
  return { rows, cols, regionOf, regions }
}

function renderBoard(layout: TectonicLayout, width = 358, height = 480) {
  const session = sampleSession()
  const scaled = {
    ...session,
    layout,
    givens: Array(layout.rows * layout.cols).fill(0),
    entries: Array(layout.rows * layout.cols).fill(0),
    solution: Array(layout.rows * layout.cols).fill(1),
    notes: Array.from({ length: layout.rows * layout.cols }, () => []),
  }
  render(
    <I18nProvider>
      <GameProvider start={scaled}>
        <Board layout={layout} />
      </GameProvider>
    </I18nProvider>,
  )
  fireEvent(screen.getByTestId('tectonic-board'), 'layout', { nativeEvent: { layout: { width, height } } })
}

describe('Board zoom rule', () => {
  it('renders a small 5x4 board without ZoomableBoard', () => {
    renderBoard(makeLayout(5, 4))
    expect(screen.getByTestId('tectonic-board-grid')).toBeTruthy()
    expect(screen.queryByTestId('tectonic-board-zoom')).toBeNull()
  })

  it('wraps a 20x20 board in ZoomableBoard because the fit cell is under 32 pt', () => {
    renderBoard(makeLayout(20, 20), 358, 480)
    expect(screen.getByTestId('tectonic-board-zoom')).toBeTruthy()
    expect(screen.getByTestId('tectonic-board-zoom-fit')).toBeTruthy()
    expect(screen.getByTestId('tectonic-board-zoom-focus-region')).toBeTruthy()
  })
})
