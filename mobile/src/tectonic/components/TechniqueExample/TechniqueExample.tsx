import { memo, useMemo } from 'react'
import { View } from 'react-native'
import { colourTectonicRegions, TECTONIC_TINT_COUNT } from '@sudoku/core'
import { UnistylesRuntime } from 'react-native-unistyles'
import { BoardGrid } from '@/gameKit/components/BoardGrid'
import { boardEdges, tectonicBoard } from '@/gameKit/utils/boardModel.utils'
import { TECTONIC_DISPLAY_LOOK } from '@/tectonic/constants/board.constants'
import { PREVIEW_SIDE } from '@/tectonic/components/AssistPreview/AssistPreview.constants'
import { cellSizeIn } from '@/utils/tectonicBoardSize.utils'
import { cellViews } from '@/tectonic/utils/cell.utils'
import { exampleHighlight, exampleSpeech, type TechniqueExample as Example } from '@/tectonic/utils/techniques.utils'
import { useIntl } from '@/i18n/hooks/useIntl'
import { styles } from './TechniqueExample.styles'

const noLabel = () => ''
const noop = () => {}

/** The example grid of a technique page, with the roles of its step. VoiceOver reads it as one text. */
export const TechniqueExample = memo(function TechniqueExample({ example }: { example: Example }) {
  const intl = useIntl()
  const { game } = example
  const { layout } = game
  const model = useMemo(() => tectonicBoard(layout), [layout])
  const edges = useMemo(() => boardEdges(model), [model])
  const cellSize = cellSizeIn(PREVIEW_SIDE, PREVIEW_SIDE, layout)
  const tints = useMemo(() => colourTectonicRegions(layout, TECTONIC_TINT_COUNT), [layout])
  const views = useMemo(
    () => cellViews(game, tints, false, undefined, exampleHighlight(example)),
    [game, tints, example],
  )
  return (
    <View style={styles.well}>
      <View
        testID="tectonic-learn-example"
        accessible
        accessibilityRole="image"
        accessibilityLabel={exampleSpeech(intl, example)}
        style={styles.frame}
        pointerEvents="none"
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
