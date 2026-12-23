import type { SkImage } from '@shopify/react-native-skia'
import { View } from 'react-native'
import { PanelButton } from '@/components/PanelButton'
import { CheckCard, LARGE_CROP_SIDE } from '@/gameKit/components/CheckCard'
import { PaperCrop } from '@/gameKit/components/PaperCrop'
import { PAD_WITH_KIND_HEIGHT } from '@/gameKit/constants/digitPad.constants'
import { useIntl } from '@/i18n/hooks/useIntl'
import type { Draft } from '@/tectonic/utils/correction.utils'
import { edgeWindow } from '@/tectonic/utils/crop.utils'
import type { Fix } from '@/tectonic/utils/suggestFix.utils'
import { styles } from './TectonicFix.styles'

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
    <CheckCard
      testID="tectonic-fix"
      progress={null}
      textKey={fix.join('-')}
      question={intl.formatMessage({ id: 'tectonic.fix.title' }, { count: fix.length })}
      questionTestID="tectonic-fix-title"
      place={intl.formatMessage({ id: 'tectonic.fix.place' }, { n: index + 1, total })}
      closeTestID="tectonic-fix-close"
      bodyHeight={PAD_WITH_KIND_HEIGHT}
      animate={animate}
      onClose={onClose}
      largeCrop={
        image && (
          <PaperCrop
            testID="paper-crop"
            image={image}
            cols={draft.cols}
            rows={draft.rows}
            at={crop.at}
            span={crop.span}
            marks={crop.marks}
            clear={crop.clear}
            label={place}
            animate={animate}
            side={LARGE_CROP_SIDE}
          />
        )
      }
    >
      <View style={styles.answers}>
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
      </View>
    </CheckCard>
  )
}
