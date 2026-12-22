import { View } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import type { SelectionTile } from '@/gameKit/hooks/useSelectionTile'
import { styles } from './TileLayer.styles'

type TileLayerProps = {
  cell: number
  cols: number
  tile: SelectionTile
  testID?: string
}

/**
 * This cell's part of the selection tile, above its fill and under its digit (ADR-026). Every cell draws the tile moved
 * by its distance from the cell, cut to its own square. So the tile slides as one, and never covers a grid line.
 * The lines sit on the cell edges, so one cell step is exactly one cell size.
 */
export function TileLayer({ cell, cols, tile, testID }: TileLayerProps) {
  const row = Math.floor(cell / cols)
  const column = cell % cols
  const style = useAnimatedStyle(() => {
    const step = tile.step.get()
    return {
      // Before the grid has its size, every cell would draw the tile at offset 0.
      opacity: step > 0 ? tile.shown.get() : 0,
      transform: [{ translateX: (tile.column.get() - column) * step }, { translateY: (tile.row.get() - row) * step }],
    }
  })
  return (
    <View style={styles.tileClip} pointerEvents="none">
      <Animated.View testID={testID ?? `cell-${cell}-tile`} style={[styles.tile, style]} />
    </View>
  )
}
