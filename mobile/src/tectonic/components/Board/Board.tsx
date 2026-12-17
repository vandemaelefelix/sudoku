import { useState } from 'react'
import { View, type LayoutChangeEvent } from 'react-native'
import type { TectonicLayout } from '@sudoku/core'
import { Grid } from '@/tectonic/components/Grid'
import { PauseLayer } from '@/tectonic/components/PauseLayer'
import { cellSizeIn } from '@/tectonic/utils/boardSize.utils'
import { styles } from './Board.styles'

/**
 * The space between the header and the tools. The grid takes the largest cells that fit.
 * Board reads no game state, so a move renders only the grid and the pause layer.
 */
export function Board({ layout }: { layout: TectonicLayout }) {
  const [space, setSpace] = useState({ width: 0, height: 0 })
  const measure = ({ nativeEvent }: LayoutChangeEvent) => setSpace(nativeEvent.layout)
  const cellSize = cellSizeIn(space.width, space.height, layout)
  return (
    <View testID="tectonic-board" style={styles.board} onLayout={measure}>
      {cellSize > 0 && (
        <View testID="tectonic-board-grid">
          <Grid layout={layout} cellSize={cellSize} />
          <PauseLayer />
        </View>
      )}
    </View>
  )
}
