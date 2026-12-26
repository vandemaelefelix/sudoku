import { Text, View } from 'react-native'
import { PanelButton } from '@/components/PanelButton'
import { useIntl } from '@/i18n/hooks/useIntl'
import { type FailureCopy, failureCopy } from '@/scan/utils/failureCopy.utils'
import { styles } from './FailurePanel.styles'

type FailurePanelProps = {
  /** The reason of the failed scan. */
  failure: string | null
  /** The panel offers another image, not the camera. */
  importFailed: boolean
  /** Required when importFailed is true. */
  onChooseImage?: (() => void) | undefined
  onRetake(): void
  /** A second way on, for a game that can start from a board by hand. */
  onFixByHand?: (() => void) | undefined
  /** The words of a game with its own failure reasons. */
  copy?: FailureCopy | undefined
}

/** The panel of a failed scan: what went wrong and a button to try again. */
export function FailurePanel({
  failure,
  importFailed,
  onChooseImage,
  onRetake,
  onFixByHand,
  copy = failureCopy(failure, importFailed),
}: FailurePanelProps) {
  const intl = useIntl()
  return (
    <View testID="correction-failure" style={styles.failure}>
      <Text style={styles.failureTitle}>{intl.formatMessage({ id: copy.title })}</Text>
      <Text style={styles.failureReason}>{intl.formatMessage({ id: copy.reason })}</Text>
      {importFailed ? (
        <PanelButton
          testID="choose-another"
          label={intl.formatMessage({ id: 'scan.failure.chooseAnother' })}
          kind="primary"
          onPress={onChooseImage}
        />
      ) : (
        <PanelButton
          testID="retake-failure"
          label={intl.formatMessage({ id: 'scan.correction.retake' })}
          kind="primary"
          onPress={onRetake}
        />
      )}
      {onFixByHand && (
        <PanelButton
          testID="fix-by-hand"
          label={intl.formatMessage({ id: 'tectonic.scan.fix' })}
          kind="second"
          onPress={onFixByHand}
        />
      )}
    </View>
  )
}
