import { Pressable, View } from 'react-native'
import { Icon, type IconName } from '@/components/Icon'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'
import { canErase, canUndo } from '@/tectonic/utils/session.utils'
import { pressedStyles } from '@/theme/pressed.styles'
import { styles } from './Tools.styles'

type ToolProps = { icon: IconName; label: string; enabled: boolean; onPress(): void }

function Tool({ icon, label, enabled, onPress }: ToolProps) {
  return (
    <Pressable
      testID={`tectonic-tool-${icon}`}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tool, !enabled && styles.off, pressed && pressedStyles.pressed]}
    >
      <Icon name={icon} tone="text" />
    </Pressable>
  )
}

/** Undo and erase (TF-13). The notes and hint tools come with their own issues. */
export function Tools() {
  const intl = useIntl()
  const { board, paused } = useGameState()
  const actions = useGameActions()
  const live = !paused && board.status === 'playing'
  return (
    <View testID="tectonic-tools" style={styles.tools}>
      <Tool
        icon="undo"
        label={intl.formatMessage({ id: 'game.tool.undo' })}
        enabled={live && canUndo(board)}
        onPress={actions.undo}
      />
      <Tool
        icon="erase"
        label={intl.formatMessage({ id: 'game.tool.erase' })}
        enabled={live && canErase(board)}
        onPress={actions.erase}
      />
    </View>
  )
}
