import { useEffect, useMemo } from 'react'
import { useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { easeOut } from '@/utils/motion.utils'
import { TILE_SLIDE_MS } from './useSelectionTile.constants'

export type SelectionTile = {
  row: SharedValue<number>
  column: SharedValue<number>
  step: SharedValue<number>
  boxExtra: SharedValue<number>
  shown: SharedValue<number>
}

/**
 * Moves the tile to the selected cell on the UI thread, so the slide renders no cell.
 * The timing follows system Reduce Motion, so with it on the tile jumps.
 */
export function useSelectionTile(cell: number | null, cols: number, cellStep: number, boxExtraSize = 0): SelectionTile {
  const row = useSharedValue(0)
  const column = useSharedValue(0)
  const step = useSharedValue(0)
  const boxExtra = useSharedValue(0)
  const shown = useSharedValue(0)
  useEffect(() => {
    step.set(cellStep)
    boxExtra.set(boxExtraSize)
  }, [cellStep, boxExtraSize, step, boxExtra])
  useEffect(() => {
    if (cell === null || cols <= 0) {
      shown.set(0)
      return
    }
    const targetRow = Math.floor(cell / cols)
    const targetCol = cell % cols
    if (shown.get() === 0) {
      row.set(targetRow)
      column.set(targetCol)
      shown.set(1)
      return
    }
    const timing = { duration: TILE_SLIDE_MS, easing: easeOut }
    row.set(withTiming(targetRow, timing))
    column.set(withTiming(targetCol, timing))
  }, [cell, cols, row, column, shown])
  return useMemo(() => ({ row, column, step, boxExtra, shown }), [row, column, step, boxExtra, shown])
}
