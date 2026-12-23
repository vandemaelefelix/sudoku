import { LEVEL_LABELS } from '@/constants/level.constants'
import { CorrectionPanel } from '@/gameKit/components/CorrectionPanel'
import type { useCorrectionMotion } from '@/gameKit/hooks/useCorrectionMotion'
import type { CorrectionLayout } from '@/gameKit/utils/correctionLayout.types'
import { useIntl } from '@/i18n/hooks/useIntl'
import { CorrectionCheck } from '@/scan/components/CorrectionCheck'
import { FailurePanel } from '@/scan/components/FailurePanel'
import type { CorrectionSession } from '@/scan/hooks/useCorrectionSession'
import { PLAY_BLOCK_TEXT } from './ScanCorrectionPanel.constants'

type ScanCorrectionPanelProps = {
  /** The session of the screen. The panel shows its state: failure, summary or check. */
  session: CorrectionSession
  layout: CorrectionLayout
  style: ReturnType<typeof useCorrectionMotion>['panelStyle']
  /** The state changes of the panel play their swap and resize. */
  motion: boolean
  /** The transition runs: the panel plays no swap, and the buttons do not rise in. */
  transitioning: boolean
  /** The dev menu labels the kind of the open cell. */
  labelKinds: boolean
  /** The panel offers another image, not the camera. */
  importFailed: boolean
  /** The top of the panel in the screen, in points. */
  onTop(y: number): void
  onHome?: (() => void) | undefined
}

/** The bottom panel of the Sudoku scan: it gives the shared panel the failure, the summary or the check of one cell. */
export function ScanCorrectionPanel({
  session,
  layout,
  style,
  motion,
  transitioning,
  labelKinds,
  importFailed,
  onTop,
  onHome,
}: ScanCorrectionPanelProps) {
  const intl = useIntl()
  const { actions, openCell, play, looks } = session
  const blockId = play.block === null ? null : PLAY_BLOCK_TEXT[play.block]
  const full = session.fullGrid && {
    ...session.fullGrid,
    onVerify: actions.verify,
    onScanAnother: actions.scanAnother,
    onHome,
  }
  return (
    <CorrectionPanel
      state={session.panel === null ? 'summary' : session.panel}
      layout={layout}
      style={style}
      onTop={onTop}
      motion={motion}
      transitioning={transitioning}
      failure={
        <FailurePanel
          failure={session.failure}
          importFailed={importFailed}
          onChooseImage={actions.chooseImage}
          onRetake={actions.retake}
        />
      }
      check={
        openCell !== null && (
          <CorrectionCheck
            cell={openCell.cell}
            look={openCell.look}
            looks={looks}
            flow={session.flow}
            image={session.image}
            hint={session.hint}
            labelKinds={labelKinds}
            animate={motion}
            onClose={actions.close}
            onDigit={actions.setDigit}
            onClear={actions.clear}
            onKind={actions.setKind}
          />
        )
      }
      summary={{
        toCheck: session.toCheck,
        conflictCount: session.conflictCount,
        level: play.level === null ? '' : intl.formatMessage({ id: LEVEL_LABELS[play.level] }),
        blockText: blockId === null ? null : intl.formatMessage({ id: blockId }),
        canPlay: play.canPlay,
        canSolve: play.canSolve,
        solutionShown: play.solution !== null,
        full,
        onStartCheck: actions.startCheck,
        onPlay: play.canPlay ? actions.play : undefined,
        onToggleSolve: actions.toggleSolution,
      }}
    />
  )
}
