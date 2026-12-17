import { memo, useMemo } from 'react'
import { Text, View } from 'react-native'
import { colourTectonicRegions, TECTONIC_TINT_COUNT, type TectonicGame } from '@sudoku/core'
import { cellEdges } from '@/tectonic/utils/cell.utils'
import { styles } from './CardGrid.styles'

/** The solved Tectonic grid at card size, with region tints, walls, givens and entries. */
export const CardGrid = memo(function CardGrid({ board }: { board: TectonicGame }) {
  const { layout, givens, entries } = board
  const tints = useMemo(() => colourTectonicRegions(layout, TECTONIC_TINT_COUNT), [layout])
  return (
    <View
      testID="tectonic-card-grid"
      style={styles.grid(layout.rows, layout.cols)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: layout.rows }, (_row, row) => (
        <View key={row} testID={`tectonic-card-row-${row}`} style={styles.row}>
          {Array.from({ length: layout.cols }, (_col, col) => {
            const cell = row * layout.cols + col
            const { right, bottom } = cellEdges(layout, cell)
            const tint = tints[layout.regionOf[cell]!]!
            const digit = givens[cell] !== 0 ? givens[cell]! : entries[cell]!
            return (
              <View key={cell} style={styles.cell(tint, right, bottom)}>
                <Text testID={`tectonic-card-cell-${cell}`} style={givens[cell] === 0 ? styles.entry : styles.given}>
                  {digit}
                </Text>
              </View>
            )
          })}
        </View>
      ))}
    </View>
  )
})
