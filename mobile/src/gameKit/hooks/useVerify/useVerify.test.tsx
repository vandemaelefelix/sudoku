import { act, renderHook } from '@testing-library/react-native'
import { generate, verifyGrid } from '@sudoku/core'
import { useVerify } from './useVerify'

type Grid = { givens: number[]; entries: number[] }
const judge = (grid: Grid) => verifyGrid(grid.givens, grid.entries)

const puzzle = generate('medium', 11)
const open = puzzle.givens.findIndex((digit) => digit === 0)
const fullGrid = (): Grid => ({
  givens: [...puzzle.givens],
  entries: puzzle.solution.map((digit, cell) => (puzzle.givens[cell] === 0 ? digit : 0)),
})

it('gives no verdict before the player taps Check', () => {
  const { result } = renderHook(() => useVerify(fullGrid(), true, judge))
  expect(result.current.verdict).toBeNull()
})

it('gives the verdict after a tap, and follows later edits', () => {
  const { result, rerender } = renderHook(({ grid }: { grid: Grid }) => useVerify(grid, true, judge), {
    initialProps: { grid: fullGrid() },
  })
  act(() => result.current.verify())
  expect(result.current.verdict).toEqual({ status: 'solved' })

  const wrong = fullGrid()
  wrong.entries[open] = ((puzzle.solution[open] ?? 0) % 9) + 1
  rerender({ grid: wrong })
  expect(result.current.verdict).toEqual({ status: 'wrong', hints: { [open]: puzzle.solution[open] } })

  rerender({ grid: fullGrid() })
  expect(result.current.verdict).toEqual({ status: 'solved' })
})

it('gives no verdict while the grid is not full, and forgets the tap', () => {
  const { result, rerender } = renderHook(
    ({ grid, full }: { grid: Grid; full: boolean }) => useVerify(grid, full, judge),
    { initialProps: { grid: fullGrid(), full: true } },
  )
  act(() => result.current.verify())
  const emptied = fullGrid()
  emptied.entries[open] = 0
  rerender({ grid: emptied, full: false })
  expect(result.current.verdict).toBeNull()

  rerender({ grid: fullGrid(), full: true })
  expect(result.current.verdict).toBeNull()
})

const maybeJudge = (valid: boolean) => (valid ? { status: 'solved' as const } : null)

it('returns null without forgetting the tap when the judge returns null', () => {
  const { result, rerender } = renderHook(({ valid }: { valid: boolean }) => useVerify(valid, true, maybeJudge), {
    initialProps: { valid: true },
  })
  act(() => result.current.verify())
  expect(result.current.verdict).toEqual({ status: 'solved' })
  rerender({ valid: false })
  expect(result.current.verdict).toBeNull()
  rerender({ valid: true })
  expect(result.current.verdict).toEqual({ status: 'solved' })
})
