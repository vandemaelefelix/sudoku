/// The neighbours of each cell. Cells are numbered row by row: `cell = row * cols + col`.
pub(crate) struct Grid {
    pub(crate) rows: usize,
    pub(crate) cols: usize,
    /// The cells that touch a cell, diagonals included.
    pub(crate) touching: Neighbours,
    /// The cells that share an edge with a cell, in ascending order.
    pub(crate) orthogonal: Neighbours,
}

/// One list for each cell, in one block of memory.
pub(crate) struct Neighbours {
    cells: Vec<usize>,
    start: Vec<usize>,
}

impl Neighbours {
    fn new(rows: usize, cols: usize, wanted: fn(usize, usize) -> bool) -> Self {
        let mut cells = Vec::new();
        let mut start = vec![0];
        for row in 0..rows {
            for col in 0..cols {
                for r in row.saturating_sub(1)..rows.min(row + 2) {
                    for c in col.saturating_sub(1)..cols.min(col + 2) {
                        if wanted(r.abs_diff(row), c.abs_diff(col)) {
                            cells.push(r * cols + c);
                        }
                    }
                }
                start.push(cells.len());
            }
        }
        Neighbours { cells, start }
    }

    pub(crate) fn of(&self, cell: usize) -> &[usize] {
        &self.cells[self.start[cell]..self.start[cell + 1]]
    }
}

impl Grid {
    pub(crate) fn new(rows: usize, cols: usize) -> Self {
        Grid {
            rows,
            cols,
            touching: Neighbours::new(rows, cols, |dr, dc| dr + dc > 0),
            orthogonal: Neighbours::new(rows, cols, |dr, dc| dr + dc == 1),
        }
    }

    pub(crate) fn cells(&self) -> usize {
        self.rows * self.cols
    }
}
