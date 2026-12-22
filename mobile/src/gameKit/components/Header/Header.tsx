import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Icon } from '@/components/Icon'
import { useIntl } from '@/i18n/hooks/useIntl'
import { pressedStyles } from '@/theme/pressed.styles'
import { styles } from './Header.styles'

type HeaderProps = {
  onBack(): void
  backTestID?: string
  timer: ReactNode
  mistakes: ReactNode
}

export function Header({ onBack, backTestID, timer, mistakes }: HeaderProps) {
  const intl = useIntl()
  return (
    <View style={styles.header}>
      <View style={styles.side}>
        <Pressable
          testID={backTestID}
          accessibilityRole="button"
          accessibilityLabel={intl.formatMessage({ id: 'common.backHome' })}
          onPress={onBack}
          style={({ pressed }) => [styles.back, pressed && pressedStyles.pressed]}
        >
          <Icon name="back" tone="text" />
        </Pressable>
      </View>
      {timer}
      <View style={[styles.side, styles.end]}>{mistakes}</View>
    </View>
  )
}
