/** An example of areas, in the shape of the region layout of `@sudoku/core`. Cells are numbered row by row. */
export type AreaLayout = {
  readonly rows: number
  readonly cols: number
  readonly regionOf: readonly number[]
  readonly regions: readonly (readonly number[])[]
}

/** The share of the areas that try for the maximum size. The others take a smaller size, so the example looks varied. */
const FULL_SHARE = 0.7

function sidesOf(cell: number, rows: number, cols: number): number[] {
  const sides: number[] = []
  if (cell >= cols) sides.push(cell - cols)
  if (cell < (rows - 1) * cols) sides.push(cell + cols)
  if (cell % cols > 0) sides.push(cell - 1)
  if (cell % cols < cols - 1) sides.push(cell + 1)
  return sides
}

/**
 * Random areas of at most maxSize cells, joined by their sides. At least one has maxSize cells, or all cells of a smaller
 * grid. It is only a picture for the Custom sheet: it gives no puzzle, and it does not call the generator.
 * random: a number from 0 up to 1.
 */
export function growAreas(rows: number, cols: number, maxSize: number, random: () => number = Math.random): AreaLayout {
  const count = rows * cols
  const regionOf = Array.from({ length: count }, () => -1)
  const regions: number[][] = []
  for (let start = 0; start < count; start++) {
    if (regionOf[start] !== -1) continue
    const id = regions.length
    // The first area starts on an empty grid, so it always reaches its size.
    const size = id === 0 || random() < FULL_SHARE ? maxSize : 2 + Math.floor(random() * (maxSize - 2))
    const cells: number[] = []
    const open = [start]
    while (cells.length < size && open.length > 0) {
      const [next] = open.splice(Math.floor(random() * open.length), 1) as [number]
      if (regionOf[next] !== -1) continue
      regionOf[next] = id
      cells.push(next)
      for (const side of sidesOf(next, rows, cols)) if (regionOf[side] === -1) open.push(side)
    }
    regions.push(cells)
  }
  return { rows, cols, regionOf, regions }
}
