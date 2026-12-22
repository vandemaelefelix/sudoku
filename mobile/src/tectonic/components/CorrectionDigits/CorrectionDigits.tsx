import { memo, type ReactNode } from 'react'
import { Text, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { NO_PULSE } from '@/constants/pulse.constants'
import { MAX_ANIMATED_CELLS } from '@/gameKit/components/BoardGrid'
import { INTRO_RISE } from '@/gameKit/constants/intro.constants'
import type { Pulse } from '@/hooks/usePulse'
import type { CellView } from '@/tectonic/utils/cell.utils'
import type { Reveal } from '@/tectonic/utils/reveal.utils'
import { cellDigitMetrics, fittedDigitSize } from '@/theme/typography'
import { popScale } from '@/utils/pulse.utils'
import { styles } from './CorrectionDigits.styles'

type SweptProps = {
  reveal: Reveal
  row: number
  col: number
  style: StyleProp<ViewStyle>
  children: ReactNode
}

type PulsedProps = {
  pulse: Pulse
  cell: number
  style: StyleProp<ViewStyle>
  children: ReactNode
}

type DigitProps = {
  cell: number
  digit: number
  digitStyle: CellView['digitStyle']
  badDigit: boolean
  row: number
  col: number
  cellSize: number
  /** The width of the frame of the grid: the cells start this far in. */
  outer: number
  reveal: Reveal | undefined
  pulse: Pulse | undefined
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

function PulsedDigit({ pulse, cell, style, children }: PulsedProps) {
  const { delays, elapsed, look } = pulse
  const pop = useAnimatedStyle(() => ({
    transform: [{ scale: popScale(elapsed.get(), delays.get()[cell] ?? NO_PULSE, look.get()) }],
  }))
  return (
    <Animated.View pointerEvents="none" style={[style, pop]}>
      {children}
    </Animated.View>
  )
}

// Only the scan transition or the solved pulse animates a digit: in the review a large board has hundreds, so they are plain views.
const Digit = memo(function Digit({
  cell,
  digit,
  digitStyle,
  badDigit,
  row,
  col,
  cellSize,
  outer,
  reveal,
  pulse,
}: DigitProps) {
  const style = [
    styles.slot,
    { left: outer + col * cellSize, top: outer + row * cellSize, width: cellSize, height: cellSize },
  ]
  const text = (
    <Text
      allowFontScaling={false}
      style={[
        styles[digitStyle],
        cellDigitMetrics(fittedDigitSize(cellSize, styles[digitStyle].fontSize)),
        badDigit && styles.badDigit,
      ]}
    >
      {digit}
    </Text>
  )
  if (reveal) {
    return (
      <SweptDigit reveal={reveal} row={row} col={col} style={style}>
        {text}
      </SweptDigit>
    )
  }
  if (pulse) {
    return (
      <PulsedDigit pulse={pulse} cell={cell} style={style}>
        {text}
      </PulsedDigit>
    )
  }
  return (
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
  pulse,
}: {
  views: readonly CellView[]
  cols: number
  cellSize: number
  outer: number
  reveal: Reveal | undefined
  pulse?: Pulse | undefined
}) {
  const activePulse = reveal === undefined && views.length <= MAX_ANIMATED_CELLS ? pulse : undefined
  return (
    <>
      {views.map((view, cell) =>
        view.digit === 0 ? null : (
          <Digit
            // oxlint-disable-next-line react/no-array-index-key -- the index is the cell position, a fixed identity
            key={cell}
            cell={cell}
            digit={view.digit}
            digitStyle={view.digitStyle}
            badDigit={view.badDigit ?? false}
            row={Math.floor(cell / cols)}
            col={cell % cols}
            cellSize={cellSize}
            outer={outer}
            reveal={reveal}
            pulse={activePulse}
          />
        ),
      )}
    </>
  )
})
