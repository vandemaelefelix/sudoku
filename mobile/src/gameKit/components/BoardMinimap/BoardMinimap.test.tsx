import { render, screen } from '@testing-library/react-native'
import type { SharedValue } from 'react-native-reanimated'
import type { BoardGeometry } from '@/gameKit/utils/boardCamera.utils'
import { I18nProvider } from '@/i18n/components/I18nProvider'
import { BoardMinimap, type BoardMinimapProps } from './BoardMinimap'

const GEOMETRY: BoardGeometry = {
  viewportWidth: 358,
  viewportHeight: 358,
  boardWidth: 344,
  boardHeight: 344,
  rows: 20,
  cols: 20,
  cellSize: 17,
  outer: 2,
}

function makeShared<T>(initial: T): SharedValue<T> {
  const holder = {
    value: initial,
    get: () => holder.value,
    set: (next: T) => {
      holder.value = next
    },
    modify: () => {},
  }
  return holder as unknown as SharedValue<T>
}

// The minimap is hidden from screen readers.
const HIDDEN = { includeHiddenElements: true }

function renderMinimap(props: Partial<BoardMinimapProps> = {}) {
  render(
    <I18nProvider>
      <BoardMinimap
        geometry={GEOMETRY}
        scale={makeShared(2)}
        tx={makeShared(0)}
        ty={makeShared(0)}
        opacity={makeShared(1)}
        ducked={makeShared(false)}
        visible
        {...props}
      />
    </I18nProvider>,
  )
}

function styleOf(testID: string) {
  const { style } = screen.getByTestId(testID, HIDDEN).props
  return Array.isArray(style) ? Object.assign({}, ...style) : style
}

describe('BoardMinimap', () => {
  it('renders nothing when not visible', () => {
    renderMinimap({ visible: false })
    expect(screen.queryByTestId('board-minimap', HIDDEN)).toBeNull()
  })

  it('draws a 64 pt overview in the bottom-right corner that takes no touch', () => {
    renderMinimap()
    expect(styleOf('board-minimap')).toMatchObject({ width: 64, height: 64, opacity: 1 })
    expect(styleOf('board-minimap').right).toBeDefined()
    expect(screen.getByTestId('board-minimap', HIDDEN).props.pointerEvents).toBe('none')
    expect(screen.queryByTestId('gesture-detector')).toBeNull()
  })

  it('does not show while it is out of the way of a tap', () => {
    renderMinimap({ ducked: makeShared(true) })
    expect(styleOf('board-minimap').opacity).toBe(0)
  })
})
