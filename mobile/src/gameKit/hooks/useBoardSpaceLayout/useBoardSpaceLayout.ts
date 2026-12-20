import { useMemo } from 'react'
import { useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useUnistyles } from 'react-native-unistyles'
import type { CorrectionLayout } from '@/gameKit/utils/correctionLayout.types'
import { boardSpaceLayout } from '@/gameKit/utils/correctionLayout.utils'

/**
 * The layout of a correction screen with a board that is not square. The screen and the scan transition both read this hook,
 * so the transition ends on the board of the screen.
 */
export function useBoardSpaceLayout(): CorrectionLayout {
  const { theme } = useUnistyles()
  const { width, height } = useWindowDimensions()
  const { top, bottom, left, right } = useSafeAreaInsets()
  const { titleBlock, panelEdge, content } = theme.size
  return useMemo(
    () => boardSpaceLayout({ width, height }, { top, bottom, left, right }, titleBlock, panelEdge, content),
    [width, height, top, bottom, left, right, titleBlock, panelEdge, content],
  )
}
