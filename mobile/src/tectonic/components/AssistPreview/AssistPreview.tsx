import { memo, useMemo } from 'react'
import { View } from 'react-native'
import { colourTectonicRegions, TECTONIC_TINT_COUNT } from '@sudoku/core'
import { CellRows } from '@/tectonic/components/Grid'
import { useTectonicAssists } from '@/tectonic/hooks/useTectonicAssists'
import { previewGame } from '@/tectonic/utils/assistPreview.utils'
import { cellSizeIn } from '@/tectonic/utils/boardSize.utils'
import { cellViews } from '@/tectonic/utils/cell.utils'
import { PREVIEW_SIDE } from './AssistPreview.constants'
import { styles } from './AssistPreview.styles'

const noLabel = () => ''
const noop = () => {}

/**
 * A small Tectonic grid with a selected cell. It reads the live assists, so it follows each switch (TF-23). It cannot be
 * tapped and VoiceOver skips it.
 */
export const AssistPreview = memo(function AssistPreview() {
  const { assists } = useTectonicAssists()
  const game = useMemo(() => previewGame(), [])
  const { layout } = game
  const tints = useMemo(() => colourTectonicRegions(layout, TECTONIC_TINT_COUNT), [layout])
  const views = useMemo(() => cellViews(game, tints, false, assists), [game, tints, assists])
  return (
    <View style={styles.well}>
      <View
        testID="tectonic-assist-preview"
        style={styles.frame}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <CellRows
          layout={layout}
          views={views}
          cellSize={cellSizeIn(PREVIEW_SIDE, PREVIEW_SIDE, layout)}
          label={noLabel}
          onSelect={noop}
          interactive={false}
        />
      </View>
    </View>
  )
})
