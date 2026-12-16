import { View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import type { TectonicHintTechniqueId, TectonicLayout } from '@sudoku/core'
import { useEased } from '@/hooks/useEased'
import { HintCard } from '@/tectonic/components/HintCard'
import { Keypad } from '@/tectonic/components/Keypad'
import { Tools } from '@/tectonic/components/Tools'
import { HINT_SLIDE } from '@/tectonic/constants/hint.constants'
import { useGameState } from '@/tectonic/hooks/useTectonicGame'
import { styles } from './Dock.styles'

/**
 * The tool row and the keypad, or the hint card in their place (ADR-032, amendment of 2026-10-22). The tool row and the
 * keypad stay in the layout under the card, so the dock keeps its height and the grid does not move. They sink and fade
 * while the card rises. With Reduce Motion, both only fade.
 */
type DockProps = {
  layout: TectonicLayout
  onLearn?: ((technique: TectonicHintTechniqueId) => void) | undefined
}

export function Dock({ layout, onLearn }: DockProps) {
  const { hint } = useGameState()
  const { theme } = useUnistyles()
  const reduceMotion = useReducedMotion()
  const open = hint !== null
  const away = useEased(open ? 1 : 0, theme.motion.medium)
  const slide = reduceMotion ? 0 : HINT_SLIDE
  const controlsStyle = useAnimatedStyle(() => ({
    opacity: 1 - away.get(),
    transform: [{ translateY: away.get() * slide }],
  }))
  return (
    <View testID="tectonic-dock" style={styles.dock}>
      <Animated.View
        testID="tectonic-dock-controls"
        style={controlsStyle}
        pointerEvents={open ? 'none' : 'auto'}
        accessibilityElementsHidden={open}
        importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
      >
        <Tools />
        <Keypad layout={layout} />
      </Animated.View>
      {hint !== null && <HintCard hint={hint} cols={layout.cols} onLearn={onLearn} />}
    </View>
  )
}
