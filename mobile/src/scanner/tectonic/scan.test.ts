/** @jest-environment node */
import type { Cv, Img } from '@/scanner/tectonic/cv/cv'
import { getPerspectiveTransform } from '@/scanner/tectonic/cv/homography'
import { loadOpencvJs } from '@/scanner/tectonic/cv/opencvJs.testkit'
import { DIGIT_CLASSES, KIND_CLASSES } from '@/scanner/classifier'
import { GOOD, NO_GRID, scanBoard } from './scan'
import { readWalls } from './walls/read'

jest.mock('./walls/read', () => {
  const actual = jest.requireActual<typeof import('./walls/read')>('./walls/read')
  return { ...actual, readWalls: jest.fn(actual.readWalls) }
})

jest.setTimeout(30000)

beforeEach(() => jest.mocked(readWalls).mockClear())

let cv: Cv
beforeAll(async () => {
  cv = (await loadOpencvJs()).cv
})

const W = 900
const H = 1100
const CELL = 60
const X0 = 150
const Y0 = 200
const OUTPUTS = { digit: 0, kind: 1 }

const model = {
  inputs: [{ shape: [81, 32, 32, 1], dataType: 'float32' }],
  outputs: [{ shape: [81, 10] }, { shape: [81, 4] }],
  runSync: () => [new Float32Array(81 * DIGIT_CLASSES).buffer, new Float32Array(81 * KIND_CLASSES.length).buffer],
}

const MAP = ['AABBB', 'ACCBD', 'ACEED', 'FFEGD', 'FHHGG', 'FHIII']

/** A synthetic page with a grid: thin lines, thick lines between two regions, a thick border. No photo (SUD-08). */
function photo(map: string[]): Img {
  const rows = map.length
  const cols = map[0]!.length
  const data = new Uint8Array(W * H * 3).fill(235)
  const ink = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < W && y < H) data.fill(30, (y * W + x) * 3, (y * W + x) * 3 + 3)
  }
  const hLine = (y: number, xa: number, xb: number, half: number) => {
    for (let x = xa; x <= xb; x++) for (let d = -half; d <= half; d++) ink(x, y + d)
  }
  const vLine = (x: number, ya: number, yb: number, half: number) => {
    for (let y = ya; y <= yb; y++) for (let d = -half; d <= half; d++) ink(x + d, y)
  }
  const x1 = X0 + cols * CELL
  const y1 = Y0 + rows * CELL
  for (let r = 0; r <= rows; r++) hLine(Y0 + r * CELL, X0 - 3, x1 + 3, r === 0 || r === rows ? 3 : 1)
  for (let c = 0; c <= cols; c++) vLine(X0 + c * CELL, Y0 - 3, y1 + 3, c === 0 || c === cols ? 3 : 1)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c + 1 < cols && map[r]![c] !== map[r]![c + 1])
        vLine(X0 + (c + 1) * CELL, Y0 + r * CELL - 3, Y0 + (r + 1) * CELL + 3, 3)
      if (r + 1 < rows && map[r]![c] !== map[r + 1]![c])
        hLine(Y0 + (r + 1) * CELL, X0 + c * CELL - 3, X0 + (c + 1) * CELL + 3, 3)
    }
  }
  return { data, width: W, height: H, channels: 3 }
}

const canon = (regions: [number, number][][]) =>
  regions
    .map((region) => region.map(([r, c]) => `${r},${c}`).join(' '))
    .sort()
    .join('|')

const expected = (map: string[]) => {
  const byLetter = new Map<string, [number, number][]>()
  map.forEach((line, r) =>
    [...line].forEach((letter, c) => byLetter.set(letter, [...(byLetter.get(letter) ?? []), [r, c]])),
  )
  return canon([...byLetter.values()])
}

describe('scanBoard', () => {
  it('tries the locked outline first and stops when it reads well', () => {
    const hint = [
      { x: X0, y: Y0 },
      { x: X0 + 5 * CELL, y: Y0 },
      { x: X0 + 5 * CELL, y: Y0 + 6 * CELL },
      { x: X0, y: Y0 + 6 * CELL },
    ]
    const result = scanBoard(cv, photo(MAP), model, OUTPUTS, { hint })
    expect(result.ok).toBe(true)
    expect(result.attempts).toHaveLength(1)
    expect(result.attempts[0]![0]).toBe('locked outline')
  })

  it('reads a straight board in one attempt, as plain data', () => {
    const result = scanBoard(cv, photo(MAP), model, OUTPUTS)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(canon(result.board.regions)).toBe(expected(MAP))
    expect(result.board.givens).toHaveLength(30)
    expect(result.confidence).toBeGreaterThanOrEqual(GOOD)
    expect(result.attempts).toHaveLength(1)
    expect(result.corners).toHaveLength(4)
    expect(JSON.parse(JSON.stringify(result.board))).toEqual(result.board)
  })

  it('reads a board that the camera sees at a slant', () => {
    const from = [
      { x: 0, y: 0 },
      { x: W, y: 0 },
      { x: W, y: H },
      { x: 0, y: H },
    ]
    const to = [
      { x: 60, y: 40 },
      { x: 820, y: 110 },
      { x: 860, y: 1040 },
      { x: 20, y: 980 },
    ]
    const slanted = cv.warpPerspective(photo(MAP), getPerspectiveTransform(from, to)!, W, H, { border: 'replicate' })
    const result = scanBoard(cv, slanted, model, OUTPUTS)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(canon(result.board.regions)).toBe(expected(MAP))
  })

  it('fails with no walls when the photo has no grid', () => {
    const blank: Img = { data: new Uint8Array(W * H * 3).fill(235), width: W, height: H, channels: 3 }
    const result = scanBoard(cv, blank, model, OUTPUTS)
    expect(result).toMatchObject({ ok: false, reason: NO_GRID, walls: null, confidence: 0 })
    expect(result.attempts).toEqual([])
  })

  it('keeps the walls when the digit step fails', () => {
    const result = scanBoard(cv, photo(MAP), { ...model, runSync: () => [] }, OUTPUTS)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.walls?.regions).toHaveLength(9)
    expect(result.confidence).toBeGreaterThan(0)
  })

  it('retries while no attempt reaches GOOD (two attempts on a short budget), and returns the walls it measured', () => {
    const big = ['AAABBB', 'AAABBB', 'AAABBB', 'AAABBB']
    let clock = 0
    const result = scanBoard(cv, photo(big), model, OUTPUTS, { budgetMs: 50, now: () => (clock += 20) })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.reason).toContain('12 cells')
    expect(result.walls?.edges.filter((e) => e.thick)).toHaveLength(4)
    expect(result.attempts.length).toBeGreaterThan(1)
  })

  it('stops after the first attempt when the budget is spent', () => {
    let clock = 0
    const big = ['AAABBB', 'AAABBB', 'AAABBB', 'AAABBB']
    const result = scanBoard(cv, photo(big), model, OUTPUTS, { budgetMs: 10, now: () => (clock += 100) })
    expect(result.attempts).toHaveLength(1)
    expect(result.warnings.join(' ')).toContain('time budget')
  })

  it('stops at the attempt cap', () => {
    const big = ['AAABBB', 'AAABBB', 'AAABBB', 'AAABBB']
    const result = scanBoard(cv, photo(big), model, OUTPUTS, { maxAttempts: 2 })
    expect(result.attempts).toHaveLength(2)
    expect(result.warnings.join(' ')).toContain('2 attempts')
  })

  it('checks the budget between the lattice and the walls of an attempt', () => {
    const big = ['AAABBB', 'AAABBB', 'AAABBB', 'AAABBB']
    const reads = jest.mocked(readWalls)
    // Calls of the clock: the start, then before and after the lattice of attempt 2.
    let clock = 0
    const result = scanBoard(cv, photo(big), model, OUTPUTS, { budgetMs: 50, now: () => (clock += 30) })
    expect(result.attempts).toHaveLength(1)
    expect(result.warnings.join(' ')).toContain('time budget')
    // Attempt 1 and the final read; attempt 2 stopped before its walls.
    expect(reads.mock.calls.length).toBeLessThanOrEqual(2)
  })

  it('skips the walls of a weak lattice, reads them for the winner only, and times the stages', () => {
    const reads = jest.mocked(readWalls)
    // A locked outline around 2 x 2 cells covers less than 2 % of the photo: its lattice is weak.
    const hint = [
      { x: X0, y: Y0 },
      { x: X0 + 2 * CELL, y: Y0 },
      { x: X0 + 2 * CELL, y: Y0 + 2 * CELL },
      { x: X0, y: Y0 + 2 * CELL },
    ]
    const result = scanBoard(cv, photo(MAP), model, OUTPUTS, { hint })
    expect(result.attempts[0]![0]).toBe('locked outline')
    expect(result.attempts[0]![1]).toBeLessThan(0.45)
    expect(reads.mock.calls.length).toBe(result.attempts.length - 1)
    expect(result.ok).toBe(true)
    expect(result.timings.map(([stage]) => stage)).toEqual(expect.arrayContaining(['lattice', 'walls', 'digits']))
  })

  it('reads the walls of a weak lattice when no other attempt exists', () => {
    const reads = jest.mocked(readWalls)
    const hint = [
      { x: X0, y: Y0 },
      { x: X0 + 2 * CELL, y: Y0 },
      { x: X0 + 2 * CELL, y: Y0 + 2 * CELL },
      { x: X0, y: Y0 + 2 * CELL },
    ]
    const result = scanBoard(cv, photo(MAP), model, OUTPUTS, { hint, retry: false })
    expect(result.attempts).toHaveLength(1)
    expect(reads).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['a point', [0, 1, 2, 3].map(() => ({ x: 100, y: 100 }))],
    ['a quad outside the photo', [0, 1, 2, 3].map((i) => ({ x: 5000 + (i % 2) * 90, y: 5000 + (i >> 1) * 90 }))],
    [
      'a bow tie',
      [
        { x: X0, y: Y0 },
        { x: X0 + 300, y: Y0 + 360 },
        { x: X0 + 300, y: Y0 },
        { x: X0, y: Y0 + 360 },
      ],
    ],
  ])('does not try %s as the locked outline', (_name, hint) => {
    const result = scanBoard(cv, photo(MAP), model, OUTPUTS, { hint })
    expect(result.ok).toBe(true)
    expect(result.attempts.map(([name]) => name)).not.toContain('locked outline')
  })

  it('makes one attempt without retry', () => {
    const big = ['AAABBB', 'AAABBB', 'AAABBB', 'AAABBB']
    expect(scanBoard(cv, photo(big), model, OUTPUTS, { retry: false }).attempts).toHaveLength(1)
  })

  it('still tries the detected outline when the hint sits on the same corners', () => {
    const rows = MAP.length
    const cols = MAP[0]!.length
    const img = photo(MAP)
    const ink = (x: number, y: number) => img.data.fill(30, (y * W + x) * 3, (y * W + x) * 3 + 3)
    // Draw a larger page border around the grid so loose detection picks it first as 'default outline 1'.
    for (let x = 40; x <= W - 40; x++) {
      for (let d = -2; d <= 2; d++) {
        ink(x, 40 + d)
        ink(x, H - 40 + d)
      }
    }
    for (let y = 40; y <= H - 40; y++) {
      for (let d = -2; d <= 2; d++) {
        ink(40 + d, y)
        ink(W - 40 + d, y)
      }
    }
    const hint = [
      { x: X0, y: Y0 },
      { x: X0 + cols * CELL, y: Y0 },
      { x: X0 + cols * CELL, y: Y0 + rows * CELL },
      { x: X0, y: Y0 + rows * CELL },
    ]
    // Make the locked outline fail so outlines(s, 'default') must still try the inner grid at the same corners.
    jest.mocked(readWalls).mockImplementationOnce(() => {
      throw new Error('weak')
    })
    const result = scanBoard(cv, img, model, OUTPUTS, { hint, retry: true })
    expect(result.ok).toBe(true)
    expect(result.attempts.map(([name]) => name)).toContain('default outline 2')
  })
})
