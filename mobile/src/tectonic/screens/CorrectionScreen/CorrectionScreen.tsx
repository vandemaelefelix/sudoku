import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import type { TectonicPuzzle } from '@sudoku/core'
import { ThemeStatusBar } from '@/components/ThemeStatusBar'
import { CorrectionBar } from '@/gameKit/components/CorrectionBar'
import { ZoomableBoard } from '@/gameKit/components/ZoomableBoard'
import { isZoomEnabled, zoomControlsHeight } from '@/gameKit/utils/boardCamera.utils'
import { useBoardSpaceLayout } from '@/gameKit/hooks/useBoardSpaceLayout'
import { useCorrectionMotion } from '@/gameKit/hooks/useCorrectionMotion'
import type { SweepTiming } from '@/gameKit/utils/sweepTiming.types'
import { useIntl } from '@/i18n/hooks/useIntl'
import { CorrectionGrid } from '@/tectonic/components/CorrectionGrid'
import { TectonicDevMenu } from '@/tectonic/components/TectonicDevMenu'
import { TectonicCorrectionPanel } from '@/tectonic/components/TectonicCorrectionPanel'
import { useTectonicCorrection } from '@/tectonic/hooks/useTectonicCorrection'
import type { ScanData } from '@/tectonic/utils/correction.utils'
import type { TectonicDevInfo } from '@/tectonic/utils/devInfo'
import type { TectonicPlayBlock } from '@/tectonic/utils/play.utils'
import { type Reveal, STILL_CURVES } from '@/tectonic/utils/reveal.utils'
import { cellSizeIn } from '@/utils/tectonicBoardSize.utils'
import { styles } from './CorrectionScreen.styles'

type CorrectionScreenProps = {
  /** The scan, as plain data. A failed scan with measured walls works too: the player adds the digits. */
  scan: ScanData
  onBack(): void
  /** The scan transition reveals the screen. Undefined when the player opens the screen without a transition. */
  reveal?: Reveal | undefined
  /** What the scan tells the dev menu. Without it, the screen has no dev menu. */
  dev?: TectonicDevInfo | undefined
  /** Runs once, when the board has mounted. The transition waits for it. */
  onBoardReady?: (() => void) | undefined
  /**
   * The player plays with a valid layout. entries: the digits of the player, one per cell, 0 for none.
   * It resolves to the reason when the puzzle cannot start. The panel shows the reason until the next edit.
   */
  onDone(result: { puzzle: TectonicPuzzle; entries: number[] }): Promise<TectonicPlayBlock | null> | void
}

/** What the bar and the panel follow: the clock of the scan transition, or nothing in the review. */
function useTiming(reveal: Reveal | undefined): SweepTiming {
  return useMemo(
    () =>
      reveal ? { clock: reveal.clock, resultsAt: reveal.resultsAt, crossFade: reveal.still } : { crossFade: false },
    [reveal],
  )
}

/**
 * The correction screen before the scan has a result: the bar and an empty board place, so the transition has the screen to
 * reveal. The scan screen swaps it for the CorrectionScreen when the result arrives. The panel comes with the result.
 */
export function CorrectionShell({ onBack, reveal }: { onBack(): void; reveal: Reveal }) {
  const intl = useIntl()
  const layout = useBoardSpaceLayout()
  const { titleStyle } = useCorrectionMotion({
    timing: useTiming(reveal),
    failed: false,
    panelHeight: layout.panel.height,
    curves: reveal.curves,
  })
  return (
    <View testID="tectonic-correct-shell" style={styles.screen} pointerEvents="none">
      <ThemeStatusBar />
      <CorrectionBar
        bar={layout.bar}
        title={layout.title}
        heading={intl.formatMessage({ id: 'tectonic.correct.title' })}
        titleStyle={titleStyle}
        interactive={false}
        onRetake={onBack}
      />
    </View>
  )
}

/**
 * The player fixes a Tectonic scan before play: the digits, given or mine, and the walls (TF-49, TF-50), with the bar and the
 * panel of the Sudoku scan. The screen reads the scan only. Nothing leaves the device (SUD-02).
 */
/** Returns the two cells on either side of a scanned edge. */
function edgeCells(edge: { r: number; c: number; down: boolean }, cols: number): [number, number] {
  const first = edge.r * cols + edge.c
  return [first, edge.down ? first + cols : first + 1]
}

export function CorrectionScreen({ scan, onBack, onDone, reveal, dev, onBoardReady }: CorrectionScreenProps) {
  const intl = useIntl()
  const { theme } = useUnistyles()
  const layout = useBoardSpaceLayout()
  const timing = useTiming(reveal)
  const transitioning = reveal !== undefined
  const correction = useTectonicCorrection(scan, { gate: !transitioning, onDone })
  const { actions, checks, draft, play } = correction
  const { motion, titleStyle, panelStyle } = useCorrectionMotion({
    timing,
    failed: false,
    panelHeight: layout.panel.height,
    curves: reveal?.curves ?? STILL_CURVES,
  })
  const { grid } = layout
  const devTools = __DEV__ && !transitioning && dev !== undefined
  const [devOpen, setDevOpen] = useState(false)
  const [showConfidence, setShowConfidence] = useState(false)
  const edgeConfidences = useMemo(() => scan.edges.map((edge) => edge.confidence), [scan])
  const fitCell = cellSizeIn(grid.width, grid.height, draft)
  // The zoom buttons sit under the board, so a zoomed board gives them their height before it picks the cell size.
  const cellSize = isZoomEnabled(fitCell)
    ? cellSizeIn(grid.width, grid.height - zoomControlsHeight(theme.size.touch, theme.space.xs), draft)
    : fitCell
  // The zoom wrapper mounts only while zoom is on, so a board that stops being zoomable loses its camera.
  const zoomOn = isZoomEnabled(fitCell)
  const selected = checks.focus?.kind === 'cell' ? checks.focus.index : null
  const focusEdge = checks.focus?.kind === 'edge' ? checks.focus.index : null
  const selectedRegionCells = useMemo(() => {
    if (selected === null) return null
    const region = correction.layout.regionOf[selected]
    return region === undefined ? null : (correction.layout.regions[region] ?? null)
  }, [correction.layout, selected])
  const fixEdges = correction.fix?.edges ?? null
  const focusCells = useMemo(() => {
    if (fixEdges !== null && fixEdges.length > 0) {
      const cells = new Set<number>()
      for (const index of fixEdges) {
        const edge = draft.edges[index]
        if (edge !== undefined) {
          const [a, b] = edgeCells(edge, draft.cols)
          cells.add(a)
          cells.add(b)
        }
      }
      return cells.size > 0 ? [...cells] : null
    }
    if (focusEdge !== null && !correction.focusFromTap) {
      const edge = draft.edges[focusEdge]
      return edge !== undefined ? edgeCells(edge, draft.cols) : null
    }
    return null
  }, [correction.focusFromTap, draft.cols, draft.edges, fixEdges, focusEdge])
  const focusKey =
    fixEdges !== null && fixEdges.length > 0
      ? `fix-${correction.fix?.index ?? 0}-${fixEdges.join(',')}`
      : focusEdge !== null && !correction.focusFromTap
        ? `edge-${focusEdge}`
        : null
  const correctionGrid = (
    <CorrectionGrid
      draft={correction.shown}
      layout={correction.layout}
      issues={correction.issues}
      selected={selected}
      focusEdge={focusEdge}
      suggested={correction.fix?.edges}
      solution={play.solution}
      edgeConfidences={devTools && showConfidence ? edgeConfidences : null}
      cellSize={cellSize}
      onSelect={actions.selectCell}
      onSelectEdge={actions.selectEdge}
      reveal={reveal}
      onReady={onBoardReady}
    />
  )

  return (
    <>
      <ThemeStatusBar />
      <View
        testID="tectonic-correct-screen"
        // Android Fabric flattens the children of a view that is no stacking context. The flip of pointerEvents between 'none'
        // and 'auto' would move the bar and the board to another native parent at the review, and the Skia canvases would blank.
        collapsable={false}
        style={[styles.screen, reveal === undefined && styles.filled]}
        pointerEvents={reveal === undefined ? 'auto' : 'none'}
      >
        <CorrectionBar
          bar={layout.bar}
          title={layout.title}
          heading={intl.formatMessage({ id: 'tectonic.correct.title' })}
          titleStyle={titleStyle}
          interactive
          onRetake={onBack}
          onOpenDev={devTools ? () => setDevOpen(true) : undefined}
        />
        <View
          testID="tectonic-correct-board"
          style={[styles.board, { left: grid.x, top: grid.y, width: grid.width, height: grid.height }]}
        >
          {cellSize > 0 &&
            (zoomOn ? (
              <ZoomableBoard
                fitCell={cellSize}
                rows={draft.rows}
                cols={draft.cols}
                outer={theme.shape.gridLine.outer}
                selectedCell={selected}
                selectionFromTap={correction.focusFromTap}
                selectedRegionCells={selectedRegionCells}
                focusCells={focusCells}
                focusKey={focusKey}
                testID="tectonic-correct-zoom"
              >
                {correctionGrid}
              </ZoomableBoard>
            ) : (
              correctionGrid
            ))}
        </View>
        <TectonicCorrectionPanel
          correction={correction}
          paper={scan.paper}
          layout={layout}
          style={panelStyle}
          motion={motion}
          transitioning={transitioning}
        />
        {devTools && (
          <TectonicDevMenu
            visible={devOpen}
            onClose={() => setDevOpen(false)}
            info={dev}
            edgeConfidences={edgeConfidences}
            showConfidence={showConfidence}
            onShowConfidence={setShowConfidence}
          />
        )}
      </View>
    </>
  )
}
