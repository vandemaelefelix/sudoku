import { useEffect, useRef, type Ref } from 'react'
import { AccessibilityInfo, Pressable, type View } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { Icon, type IconName } from '@/components/Icon'
import { useEased } from '@/hooks/useEased'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { pressedStyles } from '@/theme/pressed.styles'
import { styles } from './Tools.styles'

type ToolProps = {
  icon: IconName
  label: string
  enabled: boolean
  playing: boolean
  selected?: boolean
  onPress(): void
  testIDPrefix: string
  ref?: Ref<View>
}

/** A disabled tool fades out, and the notes fill fades in, so a change of state never jumps. */
function Tool({ icon, label, enabled, playing, selected = false, onPress, testIDPrefix, ref }: ToolProps) {
  const { theme } = useUnistyles()
  // A locked board dims the whole row, so a tool dims on its own only while the game is played.
  const opacity = useEased(enabled || !playing ? 1 : theme.opacity.disabled)
  const fill = useEased(selected ? 1 : 0)
  const toolStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }))
  const fillStyle = useAnimatedStyle(() => ({ opacity: fill.get() }))
  return (
    <Animated.View style={toolStyle}>
      <Pressable
        ref={ref}
        testID={`${testIDPrefix}-${icon}`}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !enabled, selected }}
        disabled={!enabled}
        onPress={onPress}
        style={({ pressed }) => [styles.tool, pressed && pressedStyles.pressed]}
      >
        <Animated.View
          testID={`${testIDPrefix}-${icon}-fill`}
          style={[styles.selectedFill, fillStyle]}
          pointerEvents="none"
        />
        <Icon name={icon} tone={selected ? 'accent' : 'text'} />
      </Pressable>
    </Animated.View>
  )
}

export type ToolsProps = {
  playing: boolean
  canUndo: boolean
  canErase: boolean
  notesMode: boolean
  hintOpen: boolean
  onUndo(): void
  onErase(): void
  onToggleNotesMode(): void
  onHint(): void
  testID?: string
  toolTestIDPrefix?: string
}

export function Tools({
  playing,
  canUndo,
  canErase,
  notesMode,
  hintOpen,
  onUndo,
  onErase,
  onToggleNotesMode,
  onHint,
  testID = 'tools',
  toolTestIDPrefix = 'tool',
}: ToolsProps) {
  const intl = useIntl()
  const { play } = useHaptics()
  const { theme } = useUnistyles()
  const rowOpacity = useEased(playing ? 1 : theme.opacity.locked)
  const rowStyle = useAnimatedStyle(() => ({ opacity: rowOpacity.get() }))
  // The hint card covers the tools. When it closes, VoiceOver focus returns to the Hint tool that opened it.
  const hintTool = useRef<View>(null)
  const wasOpen = useRef(hintOpen)
  useEffect(() => {
    if (wasOpen.current && !hintOpen && hintTool.current)
      AccessibilityInfo.sendAccessibilityEvent(hintTool.current, 'focus')
    wasOpen.current = hintOpen
  }, [hintOpen])
  const toggleNotes = () => {
    play('tick')
    onToggleNotesMode()
  }
  return (
    <Animated.View testID={testID} style={[styles.tools, rowStyle]}>
      <Tool
        icon="undo"
        label={intl.formatMessage({ id: 'game.tool.undo' })}
        enabled={canUndo}
        playing={playing}
        onPress={onUndo}
        testIDPrefix={toolTestIDPrefix}
      />
      <Tool
        icon="erase"
        label={intl.formatMessage({ id: 'game.tool.erase' })}
        enabled={canErase}
        playing={playing}
        onPress={onErase}
        testIDPrefix={toolTestIDPrefix}
      />
      <Tool
        icon="notes"
        label={intl.formatMessage({ id: 'game.tool.notes' })}
        enabled={playing}
        playing={playing}
        selected={notesMode}
        onPress={toggleNotes}
        testIDPrefix={toolTestIDPrefix}
      />
      <Tool
        ref={hintTool}
        icon="hint"
        label={intl.formatMessage({ id: 'game.tool.hint' })}
        enabled={playing}
        playing={playing}
        onPress={onHint}
        testIDPrefix={toolTestIDPrefix}
      />
    </Animated.View>
  )
}
