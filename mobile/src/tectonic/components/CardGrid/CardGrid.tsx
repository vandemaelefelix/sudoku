import { memo, useMemo } from 'react'
import { Text, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import { colourTectonicRegions, TECTONIC_TINT_COUNT, type TectonicGame } from '@sudoku/core'
import { BoardLines } from '@/gameKit/components/BoardLines'
import { boardEdges, tectonicBoard } from '@/gameKit/utils/boardModel.utils'
import { CARD_FRAME, CARD_LINE, CARD_WALL } from './CardGrid.constants'
import { styles } from './CardGrid.styles'

const WIDTHS = { frame: CARD_FRAME, wall: CARD_WALL, line: CARD_LINE }

/** The solved Tectonic grid at card size, with region tints, walls, givens and entries. */
export const CardGrid = memo(function CardGrid({ board }: { board: TectonicGame }) {
  const { layout, givens, entries } = board
  const { theme } = useUnistyles()
  const tints = useMemo(() => colourTectonicRegions(layout, TECTONIC_TINT_COUNT), [layout])
  const edges = useMemo(() => boardEdges(tectonicBoard(layout)), [layout])
  // Square cells that fit the card grid, so the lines of the canvas lie exactly on the cell boundaries.
  const room = theme.size.card.grid - 2 * CARD_FRAME
  const cell = Math.min(room / layout.cols, room / layout.rows)
  const width = layout.cols * cell + 2 * CARD_FRAME
  const height = layout.rows * cell + 2 * CARD_FRAME
  return (
    <View
      testID="tectonic-card-grid"
      style={styles.grid(width, height, CARD_FRAME)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: layout.rows }, (_row, row) => (
        <View key={row} testID={`tectonic-card-row-${row}`} style={styles.row}>
          {Array.from({ length: layout.cols }, (_col, col) => {
            const index = row * layout.cols + col
            const tint = tints[layout.regionOf[index]!]!
            const digit = givens[index] !== 0 ? givens[index]! : entries[index]!
            return (
              <View key={index} style={styles.cell(cell, tint)}>
                <Text testID={`tectonic-card-cell-${index}`} style={givens[index] === 0 ? styles.entry : styles.given}>
                  {digit}
                </Text>
              </View>
            )
          })}
        </View>
      ))}
      <BoardLines board={edges} width={width} height={height} cell={cell} drawFrame={false} widths={WIDTHS} />
    </View>
  )
})
