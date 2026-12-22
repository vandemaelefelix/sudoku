import { LEVEL_LABELS } from '@/constants/level.constants'
import { CorrectionPanel } from '@/gameKit/components/CorrectionPanel'
import type { useCorrectionMotion } from '@/gameKit/hooks/useCorrectionMotion'
import { type PaperPixels, usePaperImage } from '@/gameKit/hooks/usePaperImage'
import type { CorrectionLayout } from '@/gameKit/utils/correctionLayout.types'
import type { CorrectionPanelState } from '@/gameKit/utils/correctionPanel.types'
import { useIntl } from '@/i18n/hooks/useIntl'
import { TectonicFix } from '@/tectonic/components/TectonicFix'
import { TectonicCheck } from '@/tectonic/components/TectonicCheck'
import type { TectonicCorrection } from '@/tectonic/hooks/useTectonicCorrection'
import { BLOCK_TEXT, ISSUE_TEXT } from './TectonicCorrectionPanel.constants'

type TectonicCorrectionPanelProps = {
  correction: TectonicCorrection
  /** The straightened paper for the crop of the check. Without it, the check shows no crop. */
  paper: PaperPixels | undefined
  layout: CorrectionLayout
  style: ReturnType<typeof useCorrectionMotion>['panelStyle']
  /** The state changes of the panel play their swap and resize. */
  motion: boolean
  /** The transition runs: the panel plays no swap, and the buttons do not rise in. */
  transitioning: boolean
  /** The top of the panel in the screen, in points. */
  onTop(y: number): void
  onScanAnother(): void
  /** Without it, the solved panel has no Home button. */
  onHome?: (() => void) | undefined
}

/** The bottom panel of the Tectonic scan: it gives the shared panel the summary or the check of one cell or edge. */
export function TectonicCorrectionPanel({
  correction,
  paper,
  layout,
  style,
  motion,
  transitioning,
  onTop,
  onScanAnother,
  onHome,
}: TectonicCorrectionPanelProps) {
  const intl = useIntl()
  const { actions, checks, draft, issues, play } = correction
  const { fix } = correction
  // The suggested fix takes the check state: it has the crop, the text and the buttons of a check.
  const state: CorrectionPanelState =
    fix !== null ? 'check' : checks.focus === null ? 'summary' : checks.picking ? 'pick' : 'check'
  const issue =
    issues.bigRegions.length > 0
      ? 'big'
      : issues.looseWalls.length > 0
        ? 'loose'
        : issues.badDigits.length > 0
          ? 'digit'
          : null
  const full = correction.fullGrid && {
    ...correction.fullGrid,
    disabled: !correction.clean,
    onVerify: actions.verify,
    onScanAnother,
    onHome,
  }
  const blockId =
    issue !== null
      ? ISSUE_TEXT[issue]
      : full !== null
        ? null
        : play.block !== null
          ? BLOCK_TEXT[play.block]
          : play.startBlock !== null
            ? BLOCK_TEXT[play.startBlock]
            : null
  // The image waits for the first check, so the scan transition does not pay for it.
  const image = usePaperImage(paper, checks.focus !== null || fix !== null)
  return (
    <CorrectionPanel
      state={state}
      layout={layout}
      style={style}
      motion={motion}
      transitioning={transitioning}
      onTop={onTop}
      failure={null}
      check={
        fix !== null ? (
          <TectonicFix
            draft={draft}
            fix={fix.edges}
            index={fix.index}
            total={fix.total}
            image={image}
            animate={motion}
            onApply={actions.applyFix}
            onNext={actions.nextFix}
            onClose={actions.closeFix}
          />
        ) : (
          <TectonicCheck
            draft={draft}
            checks={checks}
            flow={correction.flow}
            picking={checks.picking}
            image={image}
            animate={motion}
            onClose={actions.close}
            onYes={actions.yes}
            onNo={actions.no}
            onDigit={actions.setDigit}
            onGiven={actions.setGiven}
            onWall={actions.setWall}
          />
        )
      }
      summary={{
        toCheck: correction.toCheck,
        toCheckLabel: intl.formatMessage({ id: 'tectonic.summary.toCheck' }, { count: correction.toCheck }),
        conflictCount: correction.conflictCount,
        level: play.level === null ? '' : intl.formatMessage({ id: LEVEL_LABELS[play.level] }),
        blockText: blockId === null ? null : intl.formatMessage({ id: blockId }),
        canPlay: play.canPlay,
        canSolve: play.canSolve,
        solutionShown: play.solution !== null,
        full,
        onStartCheck: actions.startCheck,
        onPlay: play.canPlay ? actions.play : undefined,
        onToggleSolve: actions.toggleSolution,
        suggestion: correction.canSuggest
          ? { label: intl.formatMessage({ id: 'tectonic.fix.offer' }), onPress: actions.startFix }
          : undefined,
      }}
    />
  )
}
