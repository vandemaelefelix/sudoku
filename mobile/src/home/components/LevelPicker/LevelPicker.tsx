import type { Level, TectonicSize } from '@sudoku/core'
import { BottomSheet } from '@/components/BottomSheet'
import { ReplaceQuestionHost } from '@/components/ConfirmReplace'
import { PanelButton } from '@/components/PanelButton'
import { LEVEL_LABELS } from '@/constants/level.constants'
import { useIntl } from '@/i18n/hooks/useIntl'
import { SIZE_NAMES } from './LevelPicker.constants'

type LevelPickerProps = {
  /** The preset size that the player tapped. Null keeps the sheet closed. */
  size: TectonicSize | null
  /** False when the loading grid takes over from the sheet. */
  animateClose?: boolean | undefined
  onPick(level: Level): void
  onClose(): void
}

/** The sheet after a preset size tap on the Tectonic side. It lists only the allowed levels of that size (TF-08, TF-33). */
export function LevelPicker({ size, animateClose, onPick, onClose }: LevelPickerProps) {
  const intl = useIntl()
  const sizeName = size === null ? '' : intl.formatMessage({ id: SIZE_NAMES[size.rows as keyof typeof SIZE_NAMES] })
  return (
    <BottomSheet
      visible={size !== null}
      animateClose={animateClose}
      title={intl.formatMessage({ id: 'tectonic.level.title' }, { name: sizeName })}
      subtitle={
        size === null
          ? undefined
          : intl.formatMessage({ id: 'tectonic.size.dimensions' }, { rows: size.rows, cols: size.cols })
      }
      testID="tectonic-level-picker"
      backdropTestID="tectonic-level-backdrop"
      onClose={onClose}
    >
      <ReplaceQuestionHost />
      {size?.levels.map((level) => (
        <PanelButton
          key={level}
          testID={`tectonic-level-${level}`}
          label={intl.formatMessage({ id: LEVEL_LABELS[level] })}
          kind="second"
          onPress={() => onPick(level)}
        />
      ))}
      <PanelButton
        testID="tectonic-level-cancel"
        label={intl.formatMessage({ id: 'common.cancel' })}
        kind="text"
        onPress={onClose}
      />
    </BottomSheet>
  )
}
