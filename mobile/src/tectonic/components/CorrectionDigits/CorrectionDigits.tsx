import { memo, type ReactNode } from 'react'
import { Text, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { INTRO_RISE } from '@/gameKit/constants/intro.constants'
import type { CellView } from '@/tectonic/utils/cell.utils'
import type { Reveal } from '@/tectonic/utils/reveal.utils'
import { cellDigitMetrics, fittedDigitSize } from '@/theme/typography'
import { styles } from './CorrectionDigits.styles'

type SweptProps = {
  reveal: Reveal
  row: number
  col: number
  style: StyleProp<ViewStyle>
  children: ReactNode
}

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

function SweptDigit({ reveal, row, col, style, children }: SweptProps) {
  const sweep = useAnimatedStyle(() => {
    const alpha = reveal ? reveal.digitAt(row, col) : 1
    return { opacity: alpha, transform: [{ translateY: reveal && !reveal.still ? (1 - alpha) * INTRO_RISE : 0 }] }
  })
  return (
    <Animated.View pointerEvents="none" style={[style, sweep]}>
      {children}
    </Animated.View>
  )
}

// Only the scan transition animates a digit: in the review a large board has hundreds, so they are plain views.
const Digit = memo(function Digit({ digit, digitStyle, row, col, cellSize, outer, reveal }: DigitProps) {
  const style = [
    styles.slot,
    { left: outer + col * cellSize, top: outer + row * cellSize, width: cellSize, height: cellSize },
  ]
  const text = (
    <Text
      allowFontScaling={false}
      style={[styles[digitStyle], cellDigitMetrics(fittedDigitSize(cellSize, styles[digitStyle].fontSize))]}
    >
      {digit}
    </Text>
  )
  return reveal ? (
    <SweptDigit reveal={reveal} row={row} col={col} style={style}>
      {text}
    </SweptDigit>
  ) : (
    <View pointerEvents="none" style={style}>
      {text}
    </View>
  )
})

/**
 * The digits of the correction board, in a layer over the cells. The tints and walls fade apart from the digits, so the digits
 * sweep in on the empty grid. reveal: undefined in the review, when every digit shows.
 */
export const CorrectionDigits = memo(function CorrectionDigits({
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
})
