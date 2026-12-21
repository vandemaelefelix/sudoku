import { memo, useMemo } from 'react'
import { Text, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import { BoardLines } from '@/gameKit/components/BoardLines'
import { boardEdges, type BoardModel } from '@/gameKit/utils/boardModel.utils'
import type { BoardEdges } from '@/gameKit/utils/boardLines.utils'
import { CARD_FRAME, CARD_LINE, CARD_WALL } from './BoardCardGrid.constants'
import { styles } from './BoardCardGrid.styles'

type CardDigit = { digit: number; given: boolean }

type BoardCardGridProps = {
  model: BoardModel
  /** The edges of the model. They must keep their identity. Without them, the grid derives them from the model. */
  edges?: BoardEdges
  /** One digit per cell, row by row. */
  digits: readonly CardDigit[]
  /** The tint index of each region. Without it, the cells draw no fill and the finish card colours apply. */
  tints?: readonly number[]
  /** The font size of the digits, in points. */
  digitSize: number
  /** The test ID prefix: `<prefix>-grid`, `<prefix>-row-N` and `<prefix>-cell-N`. */
  testIDPrefix: string
}

/**
 * The solved board at card size: equal square cells that fit the card grid, with the lines in one canvas over them (ADR-037).
 * The lines lie exactly on the cell boundaries. VoiceOver skips it: the card label says the result.
 */
export const BoardCardGrid = memo(function BoardCardGrid({
  model,
  edges,
  digits,
  tints,
  digitSize,
  testIDPrefix,
}: BoardCardGridProps) {
  const { theme } = useUnistyles()
  const { rows, cols } = model
  const lines = useMemo(() => edges ?? boardEdges(model), [edges, model])
  const card = tints === undefined
  const room = theme.size.card.grid - 2 * CARD_FRAME
  const cell = Math.min(room / cols, room / rows)
  const width = cols * cell + 2 * CARD_FRAME
  const height = rows * cell + 2 * CARD_FRAME
  const colours = card
    ? { line: theme.components.finishCard.line, wall: theme.components.finishCard.boxLine }
    : { line: theme.components.grid.cellLine, wall: theme.components.grid.frame }
  return (
    <View
      testID={`${testIDPrefix}-grid`}
      style={styles.grid(width, height, CARD_FRAME, card)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: rows }, (_row, row) => (
        <View key={row} testID={`${testIDPrefix}-row-${row}`} style={styles.row}>
          {Array.from({ length: cols }, (_col, col) => {
            const index = row * cols + col
            const { digit, given } = digits[index]!
            return (
              <View key={index} style={styles.cell(cell, tints?.[model.regionOf[index]!])}>
                <Text
                  testID={`${testIDPrefix}-cell-${index}`}
                  style={given ? styles.given(digitSize, card) : styles.entry(digitSize, card)}
                >
                  {digit}
                </Text>
              </View>
            )
          })}
        </View>
      ))}
      <BoardLines
        board={lines}
        width={width}
        height={height}
        cell={cell}
        drawFrame={card}
        widths={{ frame: CARD_FRAME, wall: CARD_WALL, line: CARD_LINE }}
        colours={colours}
      />
    </View>
  )
})
