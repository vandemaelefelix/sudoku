import { act, render, screen } from '@testing-library/react-native'
import * as Reanimated from 'react-native-reanimated'
import type { SharedValue } from 'react-native-reanimated'
import { MINIMAP_FADE_DELAY_MS, MINIMAP_FADE_MS } from '@/gameKit/constants/boardCamera.constants'
import type { BoardGeometry } from '@/gameKit/utils/boardCamera.utils'
import { I18nProvider } from '@/i18n/components/I18nProvider'
import { BoardMinimap } from './BoardMinimap'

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

describe('BoardMinimap', () => {
  it('renders nothing when not visible', () => {
    render(
      <I18nProvider>
        <BoardMinimap
          geometry={GEOMETRY}
          scale={makeShared(1)}
          tx={makeShared(0)}
          ty={makeShared(0)}
          reduceMotion={makeShared(false)}
          visible={false}
          corner="bottomRight"
          activity={0}
          onPanTo={jest.fn()}
        />
      </I18nProvider>,
    )
    expect(screen.queryByTestId('board-minimap')).toBeNull()
  })

  it('draws a 64 pt overview, fades after 1.5 s idle, and maps tap/drag to board coords', async () => {
    const delaySpy = jest.spyOn(Reanimated, 'withDelay')
    const timingSpy = jest.spyOn(Reanimated, 'withTiming')
    const onPanTo = jest.fn()
    render(
      <I18nProvider>
        <BoardMinimap
          geometry={GEOMETRY}
          scale={makeShared(2)}
          tx={makeShared(0)}
          ty={makeShared(0)}
          reduceMotion={makeShared(false)}
          visible
          corner="bottomRight"
          activity={1}
          onPanTo={onPanTo}
        />
      </I18nProvider>,
    )
    const minimap = screen.getByTestId('board-minimap')
    const style = Array.isArray(minimap.props.style) ? Object.assign({}, ...minimap.props.style) : minimap.props.style
    expect(style.width).toBe(64)
    expect(style.height).toBe(64)
    expect(style.right).toBeDefined()
    expect(delaySpy).toHaveBeenCalledWith(MINIMAP_FADE_DELAY_MS, expect.anything())
    expect(timingSpy).toHaveBeenCalledWith(0, { duration: MINIMAP_FADE_MS })

    const gesture = screen.getByTestId('gesture-detector').props.gesture.config as {
      onBegin(event: { x: number; y: number }): void
      onUpdate(event: { x: number; y: number }): void
    }
    await act(async () => {
      gesture.onBegin({ x: 32, y: 16 })
      gesture.onUpdate({ x: 64, y: 64 })
    })
    expect(onPanTo).toHaveBeenNthCalledWith(1, 172, 86)
    expect(onPanTo).toHaveBeenNthCalledWith(2, 344, 344)
  })

  it('places the minimap on the bottom-left when asked to avoid the selection', () => {
    render(
      <I18nProvider>
        <BoardMinimap
          geometry={GEOMETRY}
          scale={makeShared(2)}
          tx={makeShared(0)}
          ty={makeShared(0)}
          reduceMotion={makeShared(false)}
          visible
          corner="bottomLeft"
          activity={1}
          onPanTo={jest.fn()}
        />
      </I18nProvider>,
    )
    const minimap = screen.getByTestId('board-minimap')
    const style = Array.isArray(minimap.props.style) ? Object.assign({}, ...minimap.props.style) : minimap.props.style
    expect(style.left).toBeDefined()
  })
})
