import type { ReactNode } from 'react'
import { Platform, View } from 'react-native'
import Animated, { FadeOut, LinearTransition } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CorrectionSummary, type CorrectionSummaryProps } from '@/gameKit/components/CorrectionSummary'
import { SWAP_OUT_MS } from '@/gameKit/constants/swap.constants'
import type { useCorrectionMotion } from '@/gameKit/hooks/useCorrectionMotion'
import type { CorrectionLayout } from '@/gameKit/utils/correctionLayout.types'
import type { CorrectionPanelState } from '@/gameKit/utils/correctionPanel.types'
import { swapIn } from '@/gameKit/utils/swap.utils'
import { ThemeDecoration } from '@/theme/decorations/ThemeDecoration'
import { easeOut } from '@/utils/motion.utils'
import { PANEL_PADDING, PANEL_RESIZE_MS } from './CorrectionPanel.constants'
import { styles } from './CorrectionPanel.styles'

// The old content fades out while the new content rises in, so a change of state reads as one motion.
const SWAP_OUT = FadeOut.duration(SWAP_OUT_MS).easing(easeOut)

const PANEL_RESIZE = LinearTransition.duration(PANEL_RESIZE_MS).easing(easeOut)

type CorrectionPanelProps = {
  state: CorrectionPanelState
  layout: CorrectionLayout
  style?: ReturnType<typeof useCorrectionMotion>['panelStyle']
  /** The state changes of the panel play their swap and resize. */
  motion: boolean
  /** The transition runs: the panel plays no swap, and the buttons do not rise in. */
  transitioning: boolean
  /** The summary shows in the state summary. The panel sets its own `animate`. */
  summary?: Omit<CorrectionSummaryProps, 'animate'> | undefined
  /** The content of the state check. */
  check?: ReactNode
  /** The content of the state failure. */
  failure?: ReactNode
  /** The top of the panel in the screen, in points. It runs again when the panel grows or shrinks. */
  onTop?: ((y: number) => void) | undefined
}

/** The bottom panel: the failure, the summary or the check of one item. The game gives the content of each state. */
export function CorrectionPanel({
  state,
  layout,
  style,
  motion,
  transitioning,
  summary,
  check,
  failure,
  onTop,
}: CorrectionPanelProps) {
  const { bottom } = useSafeAreaInsets()
  const { panel, panelInset } = layout
  return (
    <Animated.View
      testID="correction-panel"
      onLayout={onTop && (({ nativeEvent }) => onTop(nativeEvent.layout.y))}
      // The check makes the panel taller. The panel grows to it instead of jumping. Not on Android: there the
      // animation left a panel that shrank and grew again below the screen edge.
      {...(motion && Platform.OS !== 'android' ? { layout: PANEL_RESIZE } : {})}
      style={[styles.panel, { left: panel.x, width: panel.width, minHeight: panel.height }, style]}
    >
      {/* The wave line marks the resting panel only. */}
      {state !== 'check' && <ThemeDecoration slot="panelEdge" />}
      <View
        style={[
          styles.panelBody,
          {
            padding: PANEL_PADDING,
            paddingHorizontal: PANEL_PADDING + panelInset,
            paddingTop: PANEL_PADDING - 4,
            paddingBottom: bottom + PANEL_PADDING,
          },
        ]}
      >
        <Animated.View
          // A new key mounts new content, so each state change plays the swap. The next item keeps the key:
          // the panel stays and the check moves its content to the new item.
          key={state}
          {...(transitioning || !motion ? {} : { entering: swapIn, exiting: SWAP_OUT })}
        >
          {state === 'failure'
            ? failure
            : state === 'summary'
              ? summary && <CorrectionSummary {...summary} animate={!transitioning && motion} />
              : check}
        </Animated.View>
      </View>
    </Animated.View>
  )
}
