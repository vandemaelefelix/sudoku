import { useMemo } from 'react'
import { UnistylesRuntime } from 'react-native-unistyles'
import { useSelectionTile as useSharedSelectionTile, type SelectionTile } from '@/gameKit/hooks/useSelectionTile'
import { LINE_CELLS } from './useSelectionTile.constants'

export type { SelectionTile }

/**
 * Moves the tile to the selected cell on the UI thread, so the slide renders no cell.
 */
export function useSelectionTile(cell: number | null, side: number): SelectionTile {
  const { step, boxExtra } = useMemo(() => {
    const { outer, box, cell: line } = UnistylesRuntime.getTheme().shape.gridLine
    const cellSize = (side - 2 * outer - 2 * box - (LINE_CELLS - 3) * line) / LINE_CELLS
    return {
      step: side > 0 ? cellSize + line : 0,
      boxExtra: box - line,
    }
  }, [side])
  return useSharedSelectionTile(cell, LINE_CELLS, step, boxExtra)
}
