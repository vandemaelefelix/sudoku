import { Canvas, Picture } from '@shopify/react-native-skia'
import { View } from 'react-native'
import { CorrectionBar } from '@/gameKit/components/CorrectionBar'
import { useCorrectionMotion } from '@/gameKit/hooks/useCorrectionMotion'
import type { CorrectionLayout } from '@/gameKit/utils/correctionLayout.types'
import { useIntl } from '@/i18n/hooks/useIntl'
import { CorrectionCells } from '@/scan/components/CorrectionCells'
import { CorrectionTile } from '@/scan/components/CorrectionTile'
import { DevMenu } from '@/scan/components/DevMenu'
import { ScanCorrectionPanel } from '@/scan/components/ScanCorrectionPanel'
import type { CaptureSession } from '@/scan/hooks/useCaptureSession'
import { useCorrectionBoard } from '@/scan/hooks/useCorrectionBoard'
import { type CorrectionExits, useCorrectionSession } from '@/scan/hooks/useCorrectionSession'
import { useDevOverlay } from '@/scan/hooks/useDevOverlay'
import { SCAN_CURVES } from '@/scan/utils/transition.utils'
import { cellRect } from '@/utils/grid.utils'
import { styles } from './CorrectionScreen.styles'

export type CorrectionProps = CorrectionExits & {
  /**
   * The capture session. In the capturing phase the clock drives every layer and the results may be null. In the review phase
   * everything shows and the player can edit.
   */
  session: Pick<CaptureSession, 'phase' | 'origin' | 'result' | 'crossFade' | 'clock' | 'resultsAt'>
  layout: CorrectionLayout
}

export function CorrectionScreen({ session: capture, layout, ...exits }: CorrectionProps) {
  const intl = useIntl()
  const correction = useCorrectionSession(capture, exits)
  const { actions, editable, looks, openCell, timing, dev } = correction
  const { grid } = layout
  const cellSize = grid.width / 9
  const { board, lines } = useCorrectionBoard(grid.width)
  const overlay = useDevOverlay({ editable, scan: dev.scan, looks, threshold: dev.threshold })
  const failed = correction.panel === 'failure'
  const { motion, titleStyle, panelStyle } = useCorrectionMotion({
    timing,
    failed,
    panelHeight: layout.panel.height,
    curves: SCAN_CURVES,
  })
  const open = openCell?.cell ?? null
  const transitioning = timing.clock !== undefined
  // The tile of the open cell. An uncertain cell keeps its own ring and fill instead. During the transition no cell is
  // open, and the tile stays away so it never slides with the grid.
  const tile =
    transitioning || open === null || looks[open]?.uncertain !== false
      ? null
      : { ...cellRect(grid, cellSize, open), size: cellSize }
  const gridBox = { position: 'absolute', left: grid.x, top: grid.y, width: grid.width, height: grid.height } as const
  // The board and the lines mount with the transition and stay hidden under it. A new Skia canvas is blank until a later
  // display frame, so a canvas that mounted at the end of the transition would blink.
  const boardBox = [gridBox, { opacity: transitioning ? 0 : 1 }]

  return (
    <View testID="correction-screen" style={[styles.screen, !transitioning && styles.screenFilled]}>
      <Canvas testID="correction-board" style={boardBox}>
        <Picture picture={board} />
      </Canvas>
      <CorrectionBar
        bar={layout.bar}
        title={layout.title}
        heading={intl.formatMessage({ id: correction.solved ? 'scan.correction.solved' : 'scan.correction.title' })}
        titleStyle={titleStyle}
        interactive={correction.panel !== null}
        onRetake={actions.retake}
        onOpenDev={overlay.devTools ? () => overlay.setOpen(true) : undefined}
      />
      <CorrectionTile rect={tile} />
      <CorrectionCells
        grid={grid}
        looks={looks}
        open={open}
        conflicts={correction.conflictCells}
        hints={correction.hints}
        solution={correction.play.solution}
        confidences={overlay.confidences}
        pulse={correction.celebrated ? correction.pulse : undefined}
        timing={timing}
        onSelect={editable ? actions.select : undefined}
      />
      <Canvas testID="correction-lines" pointerEvents="none" style={boardBox}>
        <Picture picture={lines} />
      </Canvas>
      {correction.panel !== null && (
        <ScanCorrectionPanel
          session={correction}
          layout={layout}
          style={panelStyle}
          motion={motion}
          transitioning={transitioning}
          labelKinds={overlay.devTools && overlay.labelKinds}
          // A failed import offers another image, not the camera.
          importFailed={failed && capture.origin === 'library' && exits.onChooseImage !== undefined}
          onHome={exits.onHome}
        />
      )}
      {overlay.devTools && dev.scan !== null && (
        <DevMenu
          visible={overlay.open}
          onClose={() => overlay.setOpen(false)}
          result={dev.scan}
          view={overlay.view}
          onView={overlay.setView}
          labelKinds={overlay.labelKinds}
          onLabelKinds={overlay.setLabelKinds}
          showConfidence={overlay.showConfidence}
          onShowConfidence={overlay.setShowConfidence}
          threshold={dev.threshold}
          onThreshold={dev.setThreshold}
          saveState={dev.saveState}
          onSave={dev.canSave ? actions.save : undefined}
        />
      )}
    </View>
  )
}
