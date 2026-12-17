import { Pressable, View } from 'react-native'
import { Icon, type IconName } from '@/components/Icon'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'
import { canErase, canUndo } from '@/tectonic/utils/session.utils'
import { pressedStyles } from '@/theme/pressed.styles'
import { styles } from './Tools.styles'

type ToolProps = { icon: IconName; label: string; enabled: boolean; selected?: boolean; onPress(): void }

function Tool({ icon, label, enabled, selected = false, onPress }: ToolProps) {
  return (
    <Pressable
      testID={`tectonic-tool-${icon}`}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled, selected }}
      disabled={!enabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tool, !enabled && styles.off, pressed && pressedStyles.pressed]}
    >
      <Icon name={icon} tone={selected ? 'accent' : 'text'} />
    </Pressable>
  )
}

/** Undo, erase (TF-13) and notes (TF-19). The hint tool comes with its own issue. */
export function Tools() {
  const intl = useIntl()
  const { board, paused, notesMode } = useGameState()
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
      <Tool
        icon="notes"
        label={intl.formatMessage({ id: 'game.tool.notes' })}
        enabled={live}
        selected={notesMode}
        onPress={actions.toggleNotesMode}
      />
    </View>
  )
}
