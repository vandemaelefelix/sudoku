import { Linking, Pressable, Text } from 'react-native'
import { BottomSheet } from '@/components/BottomSheet'
import { PanelButton } from '@/components/PanelButton'
import { useIntl } from '@/i18n/hooks/useIntl'
import { POLICY_URL } from '@/scanShare/constants/scanShare.constants'
import { useScanShare } from '@/scanShare/hooks/useScanShare'
import { pressedStyles } from '@/theme/pressed.styles'
import { styles } from './ScanShareNotice.styles'

/**
 * The first-upload notice (ADR-030). It opens once, after the first scan leaves the correction screen and before anything uploads.
 * It lives in the root layout, because the correction screen is gone by then. Both buttons close it for good.
 */
export function ScanShareNotice() {
  const intl = useIntl()
  const { noticeDue, acceptNotice, declineNotice } = useScanShare()
  return (
    // No onClose: a tap outside and the back button must not count as "Got it". Only the two buttons answer the notice.
    <BottomSheet visible={noticeDue} title={intl.formatMessage({ id: 'scanShare.title' })} testID="scan-share-notice">
      <Text style={styles.body}>{intl.formatMessage({ id: 'scanShare.notice.body' })}</Text>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={intl.formatMessage({ id: 'scanShare.policy' })}
        onPress={() => void Linking.openURL(POLICY_URL).catch(() => undefined)}
        style={({ pressed }) => [styles.linkTarget, pressed && pressedStyles.pressed]}
      >
        <Text style={styles.link}>{intl.formatMessage({ id: 'scanShare.policy' })}</Text>
      </Pressable>
      <PanelButton
        testID="notice-accept"
        label={intl.formatMessage({ id: 'scanShare.notice.accept' })}
        kind="primary"
        onPress={acceptNotice}
      />
      <PanelButton
        testID="notice-decline"
        label={intl.formatMessage({ id: 'scanShare.notice.decline' })}
        kind="second"
        onPress={declineNotice}
      />
    </BottomSheet>
  )
}
