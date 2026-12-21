import { act, render, screen } from '@testing-library/react-native'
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
        shown
        held={makeShared(0)}
        touches={makeShared(0)}
        visible
        corner="bottomRight"
        onDragStart={jest.fn()}
        onDragEnd={jest.fn()}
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

  it('draws a 64 pt overview and moves the camera with a tap or drag', async () => {
    const tx = makeShared(0)
    const ty = makeShared(0)
    const onDragStart = jest.fn()
    const onDragEnd = jest.fn()
    renderMinimap({ tx, ty, onDragStart, onDragEnd })
    expect(styleOf('board-minimap')).toMatchObject({ width: 64, height: 64 })
    expect(styleOf('board-minimap').right).toBeDefined()

    const gesture = screen.getByTestId('gesture-detector').props.gesture.config as {
      onBegin(event: { x: number; y: number }): void
      onUpdate(event: { x: number; y: number }): void
      onFinalize(): void
    }
    await act(async () => {
      gesture.onBegin({ x: 32, y: 32 })
    })
    expect(tx.get()).toBeCloseTo(0)
    expect(ty.get()).toBeCloseTo(0)
    await act(async () => {
      gesture.onUpdate({ x: 64, y: 64 })
      gesture.onFinalize()
    })
    // The bottom-right corner of the board, and the slack past it.
    const max = (344 * 2 - 358) / 2 + 20
    expect([tx.get(), ty.get()]).toEqual([-max, -max])
    expect(onDragStart).toHaveBeenCalledTimes(1)
    expect(onDragEnd).toHaveBeenCalledTimes(1)
  })

  it('holds the controls while a finger is on it', async () => {
    const held = makeShared(0)
    renderMinimap({ held })
    const gesture = screen.getByTestId('gesture-detector').props.gesture.config as {
      onBegin(event: { x: number; y: number }): void
      onFinalize(): void
    }
    await act(async () => {
      gesture.onBegin({ x: 32, y: 32 })
    })
    expect(held.get()).not.toBe(0)
    await act(async () => {
      gesture.onFinalize()
    })
    expect(held.get()).toBe(0)
  })

  it('takes no touch once it has faded out', () => {
    renderMinimap({ shown: false })
    expect(screen.getByTestId('board-minimap', HIDDEN).props.pointerEvents).toBe('none')
  })

  it('places the minimap on the bottom-left when asked to avoid the selection', () => {
    renderMinimap({ corner: 'bottomLeft' })
    expect(styleOf('board-minimap').left).toBeDefined()
  })
})
