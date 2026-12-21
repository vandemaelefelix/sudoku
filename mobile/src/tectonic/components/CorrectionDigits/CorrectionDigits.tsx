import { memo } from 'react'
import { Text } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { INTRO_RISE } from '@/gameKit/constants/intro.constants'
import type { CellView } from '@/tectonic/utils/cell.utils'
import type { Reveal } from '@/tectonic/utils/reveal.utils'
import { cellDigitMetrics, fittedDigitSize } from '@/theme/typography'
import { styles } from './CorrectionDigits.styles'

type DigitProps = {
  digit: number
  digitStyle: CellView['digitStyle']
  row: number
  col: number
  cellSize: number
  /** The width of the frame of the grid: the cells start this far in. */
  outer: number
  reveal: Reveal | undefined
}

// One hook per digit, not per cell: an empty cell makes no animated style, which keeps the mount of the board short.
const Digit = memo(function Digit({ digit, digitStyle, row, col, cellSize, outer, reveal }: DigitProps) {
  const sweep = useAnimatedStyle(() => {
    const alpha = reveal ? reveal.digitAt(row, col) : 1
    return { opacity: alpha, transform: [{ translateY: reveal && !reveal.still ? (1 - alpha) * INTRO_RISE : 0 }] }
  })
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.slot,
        { left: outer + col * cellSize, top: outer + row * cellSize, width: cellSize, height: cellSize },
        sweep,
      ]}
    >
      <Text
        allowFontScaling={false}
        style={[styles[digitStyle], cellDigitMetrics(fittedDigitSize(cellSize, styles[digitStyle].fontSize))]}
      >
        {digit}
      </Text>
    </Animated.View>
  )
})

/**
 * The digits of the correction board, in a layer over the cells. The tints and walls fade apart from the digits, so the digits
 * sweep in on the empty grid. reveal: undefined in the review, when every digit shows.
 */
export function CorrectionDigits({
  views,
  cols,
  cellSize,
  outer,
  reveal,
}: {
  views: readonly CellView[]
  cols: number
  cellSize: number
  outer: number
  reveal: Reveal | undefined
}) {
  return (
    <>
      {views.map((view, cell) =>
        view.digit === 0 ? null : (
          <Digit
            // oxlint-disable-next-line react/no-array-index-key -- the index is the cell position, a fixed identity
            key={cell}
            digit={view.digit}
            digitStyle={view.digitStyle}
            row={Math.floor(cell / cols)}
            col={cell % cols}
            cellSize={cellSize}
            outer={outer}
            reveal={reveal}
          />
        ),
      )}
    </>
  )
}
