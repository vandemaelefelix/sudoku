import { PANEL_HEIGHT } from '@/gameKit/constants/correctionLayout.constants'
import { boardSpaceLayout, correctionFrame } from './correctionLayout.utils'

const insets = { top: 62, bottom: 34, left: 0, right: 0 }
const view = { width: 402, height: 874 }

describe('correctionFrame', () => {
  it('puts the bar under the top inset and the panel on the bottom edge', () => {
    const frame = correctionFrame(view, insets)
    expect(frame.bar).toEqual({ x: 16, y: 62, width: 370, height: 48 })
    expect(frame.panel).toEqual({ x: 0, y: 874 - PANEL_HEIGHT - 34, width: 402, height: PANEL_HEIGHT + 34 })
    expect(frame.boardTop).toBe(62 + 48 + 28)
    expect(frame.boardBottom).toBe(frame.panel.y - 12)
  })

  it('starts the board space under a large title with the small gap', () => {
    const frame = correctionFrame(view, insets, 60)
    expect(frame.title).toEqual({ x: 16, y: 110, width: 370, height: 60 })
    expect(frame.boardTop).toBe(110 + 60 + 12)
  })

  it('centres the content of an iPad in the widest content', () => {
    const frame = correctionFrame({ width: 1024, height: 1366 }, insets, 0, 0, 700)
    expect(frame.contentWidth).toBe(700)
    expect(frame.bar.x).toBe(frame.panelInset + 16)
  })
})

describe('boardSpaceLayout', () => {
  it('gives the board the whole column between the title and the panel', () => {
    const { grid, bar, panel } = boardSpaceLayout(view, insets)
    expect(grid.x).toBe(16)
    expect(grid.width).toBe(370)
    expect(grid.y).toBe(bar.y + bar.height + 28)
    expect(grid.y + grid.height).toBe(panel.y - 12)
  })

  it('never gives a negative height', () => {
    expect(boardSpaceLayout({ width: 402, height: 200 }, insets).grid.height).toBe(0)
  })
})
