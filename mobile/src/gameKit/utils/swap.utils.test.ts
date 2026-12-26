import { SWAP_DELAY_MS, SWAP_OUT_MS, SWAP_RISE } from '@/gameKit/constants/swap.constants'
import { swapIn, swapInButtons } from './swap.utils'

describe('swapIn', () => {
  it('starts hidden and lowered by SWAP_RISE', () => {
    expect(swapIn().initialValues).toEqual({ opacity: 0, transform: [{ translateY: SWAP_RISE }] })
  })
})

it('starts the new content after the old content is gone', () => {
  expect(SWAP_DELAY_MS).toBeGreaterThanOrEqual(SWAP_OUT_MS)
})

describe('swapInButtons', () => {
  it('starts hidden in place: the buttons only fade', () => {
    expect(swapInButtons().initialValues).toEqual({ opacity: 0, transform: [{ translateY: 0 }] })
  })
})
