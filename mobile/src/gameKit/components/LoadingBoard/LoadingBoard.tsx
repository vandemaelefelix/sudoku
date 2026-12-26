import { useLayoutEffect, useRef, useState } from 'react'
import { Text, View, type LayoutChangeEvent } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import { BoardLines } from '@/gameKit/components/BoardLines'
import type { BoardEdges } from '@/gameKit/utils/boardLines.utils'
import { styles } from './LoadingBoard.styles'

type LoadingBoardProps = {
  testID: string
  rows: number
  cols: number
  /** The lines of the grid, with a stable identity. Without them the board is blank, because the size is not known. */
  edges?: BoardEdges | undefined
  /** The game screen has a caption between the header and the board. It keeps its room. */
  caption?: boolean
}

/**
 * The game screen while the game in progress loads: the empty board where the real grid comes. It does not move, so it
 * needs no Reduce Motion rule. The digits fade in with the entrance of the real grid (useGridIntro).
 */
export function LoadingBoard({ testID, rows, cols, edges, caption = false }: LoadingBoardProps) {
  const { theme } = useUnistyles()
  const space = useRef<View>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  // The same measure as the Board of a game, so the board is there on the first frame.
  useLayoutEffect(() => {
    const box = space.current?.getBoundingClientRect?.()
    if (box !== undefined) setSize({ width: box.width, height: box.height })
  }, [])
  const measure = ({ nativeEvent }: LayoutChangeEvent) => setSize(nativeEvent.layout)
  const frame = theme.shape.gridLine.outer
  const width = Math.floor(Math.min(size.width, (size.height * cols) / rows))
  const cell = (width - 2 * frame) / cols
  const height = rows * cell + 2 * frame
  return (
    <View testID={testID} style={styles.screen}>
      <View style={styles.header} />
      {caption && <Text style={styles.caption}> </Text>}
      <View ref={space} testID="loading-space" style={styles.space} onLayout={measure}>
        {width > 0 && (
          <View testID="loading-grid" style={[styles.grid, { width, height }]}>
            {edges && <BoardLines board={edges} width={width} height={height} cell={cell} />}
            {!edges && <View style={styles.blankFrame} />}
          </View>
        )}
      </View>
      <View style={styles.dock} />
    </View>
  )
}
