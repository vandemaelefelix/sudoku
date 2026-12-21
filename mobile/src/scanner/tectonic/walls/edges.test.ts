import { edgeLineKernel, SHARE_KERNEL_MAX_CELLS } from './edges'

describe('edgeLineKernel', () => {
  it('keeps the minimum length on a grid of 12 cells or fewer', () => {
    expect(edgeLineKernel(10, 10, 0.5, 80)).toEqual({ minLength: 40 })
    expect(edgeLineKernel(SHARE_KERNEL_MAX_CELLS, SHARE_KERNEL_MAX_CELLS, 0.5, 80)).toEqual({ minLength: 40 })
  })

  it('uses a fixed length when rows or columns pass 12', () => {
    expect(edgeLineKernel(20, 20, 0.5, 50)).toEqual({ length: 25 })
    expect(edgeLineKernel(8, 13, 0.5, 50)).toEqual({ length: 25 })
  })
})
