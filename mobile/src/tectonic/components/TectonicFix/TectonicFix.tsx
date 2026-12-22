import type { SkImage } from '@shopify/react-native-skia'
import { Pressable, Text, View } from 'react-native'
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated'
import { Icon } from '@/components/Icon'
import { PanelButton } from '@/components/PanelButton'
import { PaperCrop } from '@/gameKit/components/PaperCrop'
import { swapInButtons } from '@/gameKit/utils/swap.utils'
import { useIntl } from '@/i18n/hooks/useIntl'
import type { Draft } from '@/tectonic/utils/correction.utils'
import { edgeWindow } from '@/tectonic/utils/crop.utils'
import type { Fix } from '@/tectonic/utils/suggestFix.utils'
import { pressedStyles } from '@/theme/pressed.styles'
import { easeOut } from '@/utils/motion.utils'
import { styles } from './TectonicFix.styles'

/** Milliseconds the text takes to fade in for the next suggestion. Same as the check. */
const TEXT_FADE_MS = 180

type TectonicFixProps = {
  draft: Draft
  fix: Fix
  /** The number of the suggestion, from 0, and how many there are. */
  index: number
  total: number
  /** The straightened paper, for the crop of the first edge. Without it, the panel shows no crop. */
  image: SkImage | undefined
  animate: boolean
  onApply(): void
  onNext(): void
  onClose(): void
}

/** The panel state of a suggested fix: the edges to change (the grid highlights them), the crop of the first one, Apply and Next. */
export function TectonicFix({ draft, fix, index, total, image, animate, onApply, onNext, onClose }: TectonicFixProps) {
  const intl = useIntl()
  const first = draft.edges[fix[0]!]!
  const crop = edgeWindow(first.r, first.c, first.down)
  const place = intl.formatMessage(
    { id: `tectonic.correct.edge.${draft.thick[fix[0]!] ? 'wall' : 'line'}${first.down ? 'Below' : 'Right'}` as const },
    { row: first.r + 1, column: first.c + 1 },
  )
  return (
    <View testID="tectonic-fix" style={styles.check}>
      <View style={styles.head}>
        {image && (
          <PaperCrop
            testID="paper-crop"
            image={image}
            cols={draft.cols}
            rows={draft.rows}
            at={crop.at}
            span={crop.span}
            marks={crop.marks}
            label={place}
            animate={animate}
          />
        )}
        <Animated.View
          key={fix.join('-')}
          {...(animate
            ? { entering: FadeIn.duration(TEXT_FADE_MS).easing(easeOut).reduceMotion(ReduceMotion.Never) }
            : {})}
          style={styles.text}
        >
          <Text testID="tectonic-fix-title" style={styles.question}>
            {intl.formatMessage({ id: 'tectonic.fix.title' }, { count: fix.length })}
          </Text>
          <Text style={styles.place}>{intl.formatMessage({ id: 'tectonic.fix.place' }, { n: index + 1, total })}</Text>
        </Animated.View>
        <Pressable
          testID="tectonic-fix-close"
          accessibilityRole="button"
          accessibilityLabel={intl.formatMessage({ id: 'common.close' })}
          onPress={onClose}
          style={({ pressed }) => [styles.close, pressed && pressedStyles.pressed]}
        >
          <Icon name="close" tone="textMuted" />
        </Pressable>
      </View>
      <Animated.View {...(animate ? { entering: swapInButtons } : {})} style={styles.answers}>
        {total > 1 && (
          <PanelButton
            testID="tectonic-fix-next"
            label={intl.formatMessage({ id: 'tectonic.fix.next' })}
            kind="second"
            grow
            onPress={onNext}
          />
        )}
        <PanelButton
          testID="tectonic-fix-apply"
          label={intl.formatMessage({ id: 'tectonic.fix.apply' })}
          kind="primary"
          grow
          onPress={onApply}
        />
      </Animated.View>
    </View>
  )
}
