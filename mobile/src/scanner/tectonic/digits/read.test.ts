/** @jest-environment node */
import type { Img } from '@/scanner/tectonic/cv/cv'
import { loadOpencvJs } from '@/scanner/tectonic/cv/opencvJs.testkit'
import { DIGIT_CLASSES, KIND_CLASSES } from '@/scanner/classifier'
import { readCells } from './read'

const model = {
  inputs: [{ shape: [81, 32, 32, 1], dataType: 'float32' }],
  outputs: [{ shape: [81, 10] }, { shape: [81, 4] }],
  runSync: () => [new Float32Array(81 * DIGIT_CLASSES).buffer, new Float32Array(81 * KIND_CLASSES.length).buffer],
}
const outputs = { digit: 0, kind: 1 }
const flat: Img = { data: new Uint8Array(120 * 120 * 3).fill(200), width: 120, height: 120, channels: 3 }
const grid = { rows: 1, cols: 2, V: Float64Array.from([10, 10, 60, 10, 110, 10, 10, 100, 60, 100, 110, 100]) }

describe('readCells', () => {
  it('scores one batch for a 1 x 2 lattice', async () => {
    const { cv } = await loadOpencvJs()
    const result = readCells(cv, flat, grid, model, outputs)
    expect(result.ok && result.scores.count).toBe(2)
    expect(result.ok && result.scores.batches).toHaveLength(1)
  })

  it('fails instead of throwing when a corner is not placed', async () => {
    const { cv } = await loadOpencvJs()
    const V = Float64Array.from(grid.V)
    V[2] = NaN
    expect(readCells(cv, flat, { ...grid, V }, model, outputs)).toEqual({
      ok: false,
      reason: expect.stringContaining('0,0'),
    })
  })

  it('fails instead of throwing when the model throws', async () => {
    const { cv } = await loadOpencvJs()
    const broken = { ...model, runSync: () => [] }
    expect(readCells(cv, flat, grid, broken, outputs).ok).toBe(false)
  })
})
