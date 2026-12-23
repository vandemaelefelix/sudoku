import { describe, expect, it } from 'vitest'
import { generate } from './generator'
import { hardStepsPer100 } from './grade'
import { stepRange } from './stepRanges'

describe('hardStepsPer100', () => {
  it('is 0 for an easy puzzle and above 0 for a medium one', () => {
    expect(hardStepsPer100(generate(1, 8, 7, 'easy'))).toBe(0)
    const medium = generate(1, 8, 7, 'medium')
    expect(medium.level).toBe('medium')
    expect(hardStepsPer100(medium)).toBeGreaterThan(0)
  })
})

describe('stepRange', () => {
  it('has no range for easy', () => {
    expect(stepRange('easy', 5)).toBeUndefined()
  })

  it('has an ordered range for every other level and maximum region size', () => {
    for (const level of ['medium', 'hard', 'expert'] as const) {
      for (let size = 4; size <= 9; size++) {
        const [low, high] = stepRange(level, size)!
        expect(low).toBeGreaterThan(0)
        expect(high).toBeGreaterThanOrEqual(low)
      }
    }
  })
})
