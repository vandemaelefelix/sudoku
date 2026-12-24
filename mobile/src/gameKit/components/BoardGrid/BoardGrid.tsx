import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from 'react'
import { MAX_ANIMATED_CELLS } from './BoardGrid.constants'
import { View, type LayoutChangeEvent } from 'react-native'
import { UnistylesRuntime } from 'react-native-unistyles'
import { BoardCell } from '@/gameKit/components/BoardCell'
import { BoardLines } from '@/gameKit/components/BoardLines'
import { TapMark } from '@/gameKit/components/TapMark'
import type { Intro } from '@/gameKit/hooks/useGridIntro'
import type { SelectionTile } from '@/gameKit/hooks/useSelectionTile'
import type { BoardEdges } from '@/gameKit/utils/boardLines.utils'
import { boardEdges, type BoardModel } from '@/gameKit/utils/boardModel.utils'
import type { BoardLook, CellReveal, CellView, PartIDs } from '@/gameKit/utils/cellView.utils'
import type { Mark } from '@/gameKit/utils/mark.utils'
import type { Pulse } from '@/hooks/usePulse'
import { styles } from './BoardGrid.styles'

type BoardGridProps = {
  model: BoardModel
  /** The edges of the model. They must keep their identity. Without them, the grid derives them from the model. */
  edges?: BoardEdges
  views: readonly CellView[]
  /** The width of the grid with its frame, in points. Without it, the grid measures its parent. */
  width?: number
  look: BoardLook
  label(cell: number, view: CellView): string
  /** Must keep its identity: memo skips unchanged cells. */
  onSelect(cell: number): void
  /** Defaults to true, except on a display board. */
  interactive?: boolean
  /** The cells show but take no tap and no VoiceOver stop, for example while the scan transition runs. */
  disabled?: boolean
  pulse?: Pulse | undefined
  /** The scan transition reveals the cells. Keep its identity. Without it, everything shows. */
  reveal?: CellReveal | undefined
  /** Other prefixes for parts of a cell. Keep the identity. */
  ids?: PartIDs | undefined
  intro?: Intro | undefined
  tile?: SelectionTile | undefined
  /** Called with the cell size in points when it changes. The connector gives it to the selection tile. */
  onCellSize?(size: number): void
  /** The mark of the last move. Only its cell gets the mark props, so memo skips the others. */
  mark?: Mark | null
  /** The frame draws nothing and the grid draws no walls or lines: the caller draws them. */
  bare?: boolean
  testIDPrefix: string
  testID?: string
}

type BoardRowProps = Omit<
  ComponentProps<typeof BoardCell>,
  keyof CellView | 'cell' | 'label' | 'markKind' | 'markId'
> & {
  views: readonly CellView[]
  /** The cell index of the first view. */
  start: number
  label(cell: number, view: CellView): string
  /** The mark of the last move, when its cell is in this row. */
  mark: Mark | null
}

function sameView(a: CellView, b: CellView): boolean {
  const keys = Object.keys(a) as (keyof CellView)[]
  return keys.length === Object.keys(b).length && keys.every((key) => Object.is(a[key], b[key]))
}

function sameRow(a: BoardRowProps, b: BoardRowProps): boolean {
  const keys = Object.keys(b) as (keyof BoardRowProps)[]
  // The count: pulse, intro and tile are left out, not undefined, when the grid stops passing them.
  if (Object.keys(a).length !== keys.length) return false
  return keys.every((key) =>
    key === 'views'
      ? a.views.length === b.views.length && a.views.every((view, i) => sameView(view, b.views[i]!))
      : Object.is(a[key], b[key]),
  )
}

/** One row of cells. A large board has hundreds of cells, so a change skips the whole of each row that it leaves alone. */
const BoardRow = memo(function BoardRow({ views, start, label, mark, ...cellProps }: BoardRowProps) {
  return (
    <View style={styles.row}>
      {views.map((view, column) => {
        const cell = start + column
        const marked = mark !== null && mark.cell === cell
        return (
          <BoardCell
            key={cell}
            {...cellProps}
            {...view}
            cell={cell}
            label={label(cell, view)}
            markKind={marked ? mark.kind : undefined}
            markId={marked ? mark.id : undefined}
          />
        )
      })}
    </View>
  )
}, sameRow)

/**
 * The framed rows of equal square cells, with the lines in one layer over them (ADR-037). The grid knows no game: the
 * engine of a game gives it the views. It reads no theme hook: the cells use stylesheet colours and only the lines
 * layer subscribes to the theme. Without a fixed width it measures itself, so the cell size is (width - frame) / columns.
 */
export function BoardGrid({
  model,
  edges,
  views,
  width,
  look,
  label,
  onSelect,
  interactive = !look.display,
  disabled = false,
  pulse,
  reveal,
  ids,
  intro,
  tile,
  mark = null,
  bare = false,
  onCellSize,
  testIDPrefix,
  testID = 'board-grid',
}: BoardGridProps) {
  const frame = useRef<View>(null)
  const [measured, setMeasured] = useState(0)
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => setMeasured(nativeEvent.layout.width)
  const { outer } = UnistylesRuntime.getTheme().shape.gridLine
  const { rows, cols } = model
  const lines = useMemo(() => edges ?? boardEdges(model), [edges, model])
  const animated = interactive && rows * cols <= MAX_ANIMATED_CELLS
  const side = width ?? measured
  const cellSize = side > 0 ? (side - 2 * outer) / cols : 0
  // The new architecture knows the layout before the first paint, so a state set here draws the cells on the first frame.
  // onLayout comes a frame later and follows a resize.
  useLayoutEffect(() => {
    if (width !== undefined) return
    const box = frame.current?.getBoundingClientRect?.()
    if (box !== undefined) setMeasured(box.width)
  }, [width])
  useEffect(() => onCellSize?.(cellSize), [cellSize, onCellSize])
  return (
    <View
      ref={frame}
      testID={testID}
      style={[
        bare ? styles.bareFrame : styles.frame,
        width === undefined && styles.stretch,
        width !== undefined && { width },
      ]}
      {...(width === undefined ? { onLayout } : {})}
      accessibilityElementsHidden={!interactive}
      importantForAccessibility={interactive ? 'auto' : 'no-hide-descendants'}
    >
      {(width !== undefined || measured > 0) &&
        Array.from({ length: rows }, (_row, row) => (
          <BoardRow
            key={row}
            views={views.slice(row * cols, (row + 1) * cols)}
            start={row * cols}
            label={label}
            mark={mark !== null && Math.floor(mark.cell / cols) === row ? mark : null}
            cols={cols}
            size={cellSize}
            shadeOpacity={look.shadeOpacity}
            digitSize={look.digitSize ?? 'full'}
            digitFit={look.digitFit ?? 'fit'}
            digitFade={look.digitFade ?? false}
            outerTile={look.outerTile ?? false}
            strongTarget={look.strongTarget ?? false}
            disabled={disabled}
            interactive={interactive}
            ring={look.ring}
            reveal={reveal}
            ids={ids}
            testIDPrefix={testIDPrefix}
            {...(animated && pulse ? { pulse } : {})}
            {...(animated && intro ? { intro } : {})}
            {...(animated && tile ? { tile } : {})}
            onSelect={onSelect}
          />
        ))}
      {!bare && cellSize > 0 && <TapMark cols={cols} cellSize={cellSize} outer={outer} />}
      {!bare && cellSize > 0 && (
        <BoardLines
          board={lines}
          width={side}
          height={rows * cellSize + 2 * outer}
          cell={cellSize}
          drawFrame={false}
          narrow={!look.display}
        />
      )}
    </View>
  )
}
