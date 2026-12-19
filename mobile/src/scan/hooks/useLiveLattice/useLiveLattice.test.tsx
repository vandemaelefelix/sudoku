import { act, renderHook } from '@testing-library/react-native'
import { useAnimatedReaction } from 'react-native-reanimated'
import type { FrameDetection } from '@/scan/hooks/useFrameTracking'
import { DEFAULT_LIVE_LATTICE, useLiveLattice } from './useLiveLattice'

type Reaction = [() => number, (key: number, previous: number | undefined) => void]

function setup() {
  const detection = { value: null as FrameDetection | null } as never
  const hook = renderHook(() => useLiveLattice(detection))
  const [prepare, react] = jest.mocked(useAnimatedReaction).mock.calls.at(-1)! as unknown as Reaction
  return {
    hook,
    prepare,
    react,
    set: (value: FrameDetection | null) => ((detection as { value: unknown }).value = value),
  }
}

const frame = (lattice?: { rows: number; cols: number }): FrameDetection => ({
  quad: null,
  timestamp: 1,
  aspect: 0.5,
  switches: 0,
  ...(lattice === undefined ? {} : { lattice }),
})

it('starts with a 5 x 5 lattice without box lines', () => {
  const { hook } = setup()
  expect(hook.result.current).toEqual({ rows: 5, cols: 5, box: 0 })
  expect(DEFAULT_LIVE_LATTICE).toEqual({ rows: 5, cols: 5, box: 0 })
})

it('takes the rows and columns of the live lattice', async () => {
  const { hook, prepare, react, set } = setup()
  set(frame({ rows: 7, cols: 8 }))
  await act(async () => {
    react(prepare(), undefined)
    await Promise.resolve()
  })
  expect(hook.result.current).toEqual({ rows: 7, cols: 8, box: 0 })
})

it('keeps the last lattice when a frame has none', async () => {
  const { hook, prepare, react, set } = setup()
  set(frame({ rows: 7, cols: 8 }))
  await act(async () => {
    react(prepare(), undefined)
    await Promise.resolve()
  })
  expect(hook.result.current).toEqual({ rows: 7, cols: 8, box: 0 })
  const first = hook.result.current
  set(frame())
  const emptyKey = prepare()
  expect(emptyKey).toBe(0)
  await act(async () => {
    react(emptyKey, 708)
    await Promise.resolve()
  })
  set(frame({ rows: 7, cols: 8 }))
  await act(async () => {
    react(prepare(), 0)
    await Promise.resolve()
  })
  expect(hook.result.current).toBe(first)
})
