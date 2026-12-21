import { memo, useMemo } from 'react'
import { View } from 'react-native'
import { colourTectonicRegions, TECTONIC_TINT_COUNT } from '@sudoku/core'
import { UnistylesRuntime } from 'react-native-unistyles'
import { BoardGrid } from '@/gameKit/components/BoardGrid'
import { boardEdges, tectonicBoard } from '@/gameKit/utils/boardModel.utils'
import { TECTONIC_DISPLAY_LOOK } from '@/tectonic/constants/board.constants'
import { useTectonicAssists } from '@/tectonic/hooks/useTectonicAssists'
import { previewGame } from '@/tectonic/utils/assistPreview.utils'
import { cellSizeIn } from '@/utils/tectonicBoardSize.utils'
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
  const model = useMemo(() => tectonicBoard(layout), [layout])
  const edges = useMemo(() => boardEdges(model), [model])
  const cellSize = cellSizeIn(PREVIEW_SIDE, PREVIEW_SIDE, layout)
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
        <BoardGrid
          model={model}
          edges={edges}
          views={views}
          width={layout.cols * cellSize + 2 * UnistylesRuntime.getTheme().shape.gridLine.outer}
          look={TECTONIC_DISPLAY_LOOK}
          label={noLabel}
          onSelect={noop}
          testIDPrefix="tectonic-cell"
          testID="tectonic-grid"
        />
      </View>
    </View>
  )
})
