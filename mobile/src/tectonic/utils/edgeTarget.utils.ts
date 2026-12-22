import { EDGE_HIT, EDGE_HIT_SHARE } from '@/tectonic/constants/correction.constants'

/** The thickness of an edge target in points: 16 on a normal board, a share of the cell on a large one. */
export function edgeHit(cellSize: number): number {
  return Math.min(EDGE_HIT, cellSize * EDGE_HIT_SHARE)
}

/** The box of the target of one edge, in points, from the corner of the board. The target stops one thickness short of the corners. */
export function edgeTarget(r: number, c: number, down: boolean, cellSize: number, outer: number) {
  const hit = edgeHit(cellSize)
  return down
    ? {
        left: outer + c * cellSize + hit / 2,
        top: outer + (r + 1) * cellSize - hit / 2,
        width: cellSize - hit,
        height: hit,
      }
    : {
        left: outer + (c + 1) * cellSize - hit / 2,
        top: outer + r * cellSize + hit / 2,
        width: hit,
        height: cellSize - hit,
      }
}
