import type { SkImage } from '@shopify/react-native-skia'
import { useState } from 'react'
import { View, type GestureResponderEvent } from 'react-native'
import { PanelButton } from '@/components/PanelButton'
import { SegmentedControl } from '@/components/SegmentedControl'
import { CheckCard, LARGE_CROP_SIDE } from '@/gameKit/components/CheckCard'
import { DigitPad } from '@/gameKit/components/DigitPad'
import { PaperCrop } from '@/gameKit/components/PaperCrop'
import { PAD_WITH_KIND_HEIGHT } from '@/gameKit/constants/digitPad.constants'
import { useTapGuard } from '@/gameKit/hooks/useTapGuard'
import { useIntl } from '@/i18n/hooks/useIntl'
import type { Draft } from '@/tectonic/utils/correction.utils'
import { cellWindow, edgeWindow } from '@/tectonic/utils/crop.utils'
import { type CheckItem, type CheckState, needsCheck } from '@/tectonic/utils/correctionFlow.utils'
import { styles } from './TectonicCheck.styles'

type TectonicCheckProps = {
  draft: Draft
  checks: CheckState
  /** The items that the scan was unsure of, in reading order. */
  flow: readonly CheckItem[]
  /** The straightened paper, for the crop. Without it, the panel shows no crop. */
  image: SkImage | undefined
  /** Move with motion: the text fades, and the answers follow the panel swap. False with Reduce Motion. */
  animate: boolean
  onClose(): void
  onDigit(digit: number, given: boolean): void
  /** Only the kind of the digit changes. The pad stays open. */
  onGiven(given: boolean): void
  onWall(thick: boolean): void
}

/**
 * The digits of the open cell, with the choice between a printed digit and a digit of the player. The keys stay mounted from
 * cell to cell, so only the highlight moves. A new cell takes its own choice.
 */
function Pad({
  cell,
  draft,
  onDigit,
  onGivenOnly,
}: {
  cell: number
  draft: Draft
  onDigit(digit: number, given: boolean, event?: GestureResponderEvent): void
  onGivenOnly(given: boolean): void
}) {
  const intl = useIntl()
  const digit = draft.digits[cell]!
  // A cell with no digit gets a given: a missed printed digit is the common case, as in the Sudoku check.
  const [choice, setChoice] = useState<{ cell: number; given: boolean }>()
  const given = choice?.cell === cell ? choice.given : digit === 0 || draft.given[cell]!
  return (
    <DigitPad
      place={{ row: Math.floor(cell / draft.cols) + 1, column: (cell % draft.cols) + 1 }}
      current={digit}
      onPick={(next, event) => onDigit(next, given, event)}
    >
      <SegmentedControl
        testID="tectonic-correct-kind"
        placeKey={cell}
        options={[
          { value: 'given', label: intl.formatMessage({ id: 'tectonic.correct.given' }) },
          { value: 'mine', label: intl.formatMessage({ id: 'tectonic.correct.mine' }) },
        ]}
        value={given ? 'given' : 'mine'}
        onChange={(value) => {
          setChoice({ cell, given: value === 'given' })
          if (digit !== 0) onGivenOnly(value === 'given')
        }}
      />
    </DigitPad>
  )
}

/**
 * The check of the Tectonic correction panel: one cell or one edge and the question about it. A cell has the digit pad with the
 * read highlighted. An edge has the Thin and Thick buttons with the read highlighted. The crop shows the paper at the item. A board
 * that the player fixed by hand has no paper and no crop.
 */
export function TectonicCheck({
  draft,
  checks,
  flow,
  image,
  animate,
  onClose,
  onDigit,
  onGiven,
  onWall,
}: TectonicCheckProps) {
  const intl = useIntl()
  const fresh = useTapGuard()
  const item = checks.focus
  if (item === null) return null
  const unsure = needsCheck(draft, item)
  const done = flow.filter((flowItem) => !needsCheck(draft, flowItem)).length
  const key = `${item.kind}-${item.index}`
  const card = {
    testID: 'correction-check',
    progress: unsure
      ? {
          label: intl.formatMessage({ id: 'tectonic.check.progress' }, { done, total: flow.length }),
          dots: flow.map((flowItem) => ({
            key: `${flowItem.kind}-${flowItem.index}`,
            done: !needsCheck(draft, flowItem),
            now: flowItem.kind === item.kind && flowItem.index === item.index,
          })),
        }
      : null,
    textKey: key,
    bodyHeight: PAD_WITH_KIND_HEIGHT,
    animate,
    onClose,
  }

  if (item.kind === 'cell') {
    const row = Math.floor(item.index / draft.cols)
    const column = item.index % draft.cols
    const digit = draft.digits[item.index]!
    const crop = cellWindow(row, column)
    let question = intl.formatMessage({ id: 'scan.question.what' })
    if (!unsure) {
      question = intl.formatMessage(digit === 0 ? { id: 'scan.question.fill' } : { id: 'scan.question.change' }, {
        digit,
      })
    }
    return (
      <CheckCard
        {...card}
        question={question}
        place={intl.formatMessage({ id: 'scan.cell.place' }, { row: row + 1, column: column + 1 })}
        crop={
          image && (
            <PaperCrop
              testID="paper-crop"
              image={image}
              cols={draft.cols}
              rows={draft.rows}
              at={crop.at}
              span={crop.span}
              marks={crop.marks}
              label={intl.formatMessage({ id: 'scan.crop.label' }, { row: row + 1, column: column + 1 })}
              animate={animate}
            />
          )
        }
      >
        <Pad
          cell={item.index}
          draft={draft}
          onDigit={(next, given, event) => {
            if (fresh(key, event)) onDigit(next, given)
          }}
          onGivenOnly={onGiven}
        />
      </CheckCard>
    )
  }

  const { r, c, down } = draft.edges[item.index]!
  const thick = draft.thick[item.index]!
  const place = intl.formatMessage(
    { id: down ? 'tectonic.correct.edge.placeBelow' : 'tectonic.correct.edge.placeRight' },
    { row: r + 1, column: c + 1 },
  )
  const crop = edgeWindow(r, c, down)
  return (
    <CheckCard
      {...card}
      question={intl.formatMessage({ id: 'tectonic.check.edge' })}
      place={place}
      largeCrop={
        image && (
          <PaperCrop
            testID="paper-crop"
            image={image}
            cols={draft.cols}
            rows={draft.rows}
            at={crop.at}
            span={crop.span}
            marks={crop.marks}
            clear={crop.clear}
            label={place}
            animate={animate}
            side={LARGE_CROP_SIDE}
          />
        )
      }
    >
      <View style={styles.answers}>
        {([false, true] as const).map((wall) => (
          <PanelButton
            key={wall ? 'wall' : 'line'}
            testID={wall ? 'tectonic-correct-wall' : 'tectonic-correct-line'}
            label={intl.formatMessage({ id: wall ? 'tectonic.correct.wall' : 'tectonic.correct.line' })}
            kind={thick === wall ? 'primary' : 'second'}
            pressed={thick === wall}
            icon={
              <View
                testID={wall ? 'stroke-thick' : 'stroke-thin'}
                style={[styles.stroke, wall && styles.strokeThick, thick === wall && styles.strokeOnPrimary]}
              />
            }
            grow
            onPress={(event) => {
              if (fresh(key, event)) onWall(wall)
            }}
          />
        ))}
      </View>
    </CheckCard>
  )
}
