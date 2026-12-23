import { StatusBar } from 'expo-status-bar'
import { Linking, Text, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import { PanelButton } from '@/components/PanelButton'
import { useIntl } from '@/i18n/hooks/useIntl'
import { styles } from './CameraPermission.styles'

function ChooseButton({
  onChooseImage,
  kind,
}: {
  onChooseImage: (() => void) | undefined
  kind: 'primary' | 'second'
}) {
  const intl = useIntl()
  if (onChooseImage === undefined) return null
  return (
    <PanelButton
      testID="choose-image"
      label={intl.formatMessage({ id: 'scan.camera.library' })}
      kind={kind}
      onPress={onChooseImage}
    />
  )
}

/** waiting: the permission prompt is open. denied: the user said no. missing: the phone has no back camera. */
export type CameraBlock = 'waiting' | 'denied' | 'missing'

/** The text of the denied screen: one per game. */
export type DeniedMessage = 'scan.camera.denied' | 'tectonic.scan.denied'

/**
 * The screen in place of the camera, when the app cannot use it. onChooseImage: a scan of an image from the photo library still
 * works without the camera, so the denied and missing screens offer it.
 */
export function CameraPermission({
  block,
  onChooseImage,
  deniedMessage = 'scan.camera.denied',
}: {
  block: CameraBlock
  onChooseImage?: () => void
  deniedMessage?: DeniedMessage
}) {
  const { theme } = useUnistyles()
  const intl = useIntl()
  if (block === 'waiting') {
    return (
      <View testID="camera-waiting" style={styles.message}>
        <StatusBar style={theme.statusBar} />
      </View>
    )
  }
  if (block === 'denied') {
    return (
      <View testID="camera-denied" style={styles.message}>
        <StatusBar style={theme.statusBar} />
        <Text style={styles.text}>{intl.formatMessage({ id: deniedMessage })}</Text>
        <View style={styles.actions}>
          <PanelButton
            testID="open-settings"
            label={intl.formatMessage({ id: 'scan.camera.openSettings' })}
            kind="primary"
            onPress={() => void Linking.openSettings()}
          />
          <ChooseButton onChooseImage={onChooseImage} kind="second" />
        </View>
      </View>
    )
  }
  return (
    <View testID="camera-missing" style={styles.message}>
      <StatusBar style={theme.statusBar} />
      <Text style={styles.text}>{intl.formatMessage({ id: 'scan.camera.missing' })}</Text>
      <View style={styles.actions}>
        <ChooseButton onChooseImage={onChooseImage} kind="primary" />
      </View>
    </View>
  )
}
