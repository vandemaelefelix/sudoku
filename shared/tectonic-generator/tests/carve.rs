use tectonic_generator::{build_layout, grade, Carver, Grade, Layout, Level};

const LEVELS: [Level; 4] = [Level::Easy, Level::Medium, Level::Hard, Level::Expert];

struct Board {
    layout: Layout,
    solution: Vec<u8>,
    order: Vec<usize>,
}

impl Board {
    fn new(rows: u32, cols: u32, max: u32, seed: u32) -> (Self, Random) {
        let filled = build_layout(rows, cols, max, seed).expect("a layout");
        let mut random = Random(u64::from(seed) + 1);
        let mut order = (0..(rows * cols) as usize).collect::<Vec<_>>();
        random.shuffle(&mut order);
        let layout = Layout::new(rows, cols, &filled.region_of);
        (Board { layout, solution: filled.solution, order }, random)
    }
}

/// Xorshift. It only has to give a different order for each board.
struct Random(u64);

impl Random {
    fn below(&mut self, n: usize) -> usize {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        (self.0 % n as u64) as usize
    }

    fn shuffle(&mut self, cells: &mut [usize]) {
        for i in (1..cells.len()).rev() {
            cells.swap(i, self.below(i + 1));
        }
    }
}

fn graded(layout: &Layout, givens: &[u8]) -> Grade {
    grade(layout, givens, &mut 0)
}

fn solves(layout: &Layout, givens: &[u8], limit: Level) -> bool {
    let grade = graded(layout, givens);
    grade.solved && grade.level <= limit
}

/// The whole board is solved again after each removal. It defines the right answer.
fn assert_removals_match(board: &Board, carver: &mut Carver, order: &[usize], limit: Level, name: &str) {
    let mut givens = carver.givens();
    for &cell in order {
        let kept = std::mem::replace(&mut givens[cell], 0);
        let want = kept != 0 && solves(&board.layout, &givens, limit);
        assert_eq!(carver.remove(cell).removed, want, "{name}, cell {cell}");
        if !want {
            givens[cell] = kept;
        }
    }
    assert_eq!(carver.givens(), givens, "{name}");
}

#[test]
fn every_removal_gives_the_answer_of_the_whole_board_check() {
    const GRIDS: [(u32, u32); 5] = [(5, 4), (8, 7), (5, 4), (8, 7), (11, 9)];
    for i in 0..200 {
        let (rows, cols) = GRIDS[i as usize % GRIDS.len()];
        let limit = LEVELS[i as usize / GRIDS.len() % 4];
        let smallest = if rows * cols <= 64 { 4 } else { 5 };
        let max = smallest + i / 20 % (10 - smallest);
        let (board, _) = Board::new(rows, cols, max, i);
        let mut carver = Carver::new(&board.layout, &board.solution, limit);
        let name = format!("{rows}x{cols}/{max} {limit:?} seed {i}");
        assert_removals_match(&board, &mut carver, &board.order, limit, &name);
    }
}

#[test]
fn every_removal_gives_the_same_answer_on_large_grids() {
    let settings = [(16, 7, Level::Expert), (16, 9, Level::Hard), (25, 5, Level::Expert), (25, 9, Level::Medium)];
    for (side, max, limit) in settings {
        let (board, _) = Board::new(side, side, max, 1);
        let mut carver = Carver::new(&board.layout, &board.solution, limit);
        assert_removals_match(&board, &mut carver, &board.order, limit, &format!("{side}x{side}/{max}"));
    }
}

#[test]
fn a_restored_patch_goes_again_in_a_new_order() {
    for limit in LEVELS {
        for (rows, cols, max) in [(8, 7, 5), (11, 9, 6)] {
            for seed in 0..3 {
                let (board, mut random) = Board::new(rows, cols, max, seed);
                let mut carver = Carver::new(&board.layout, &board.solution, limit);
                for &cell in &board.order {
                    carver.remove(cell);
                }
                for round in 0..10 {
                    let top = random.below(rows as usize - 4);
                    let left = random.below(cols as usize - 4);
                    let mut patch: Vec<usize> = (0..25).map(|k| (top + k / 5) * cols as usize + left + k % 5).collect();
                    for &cell in &patch {
                        carver.restore(cell);
                        assert_eq!(carver.givens()[cell], board.solution[cell]);
                    }
                    random.shuffle(&mut patch);
                    let name = format!("{rows}x{cols} {limit:?} seed {seed} round {round}");
                    assert_removals_match(&board, &mut carver, &patch, limit, &name);
                }
            }
        }
    }
}

#[test]
fn the_levels_below_needed_do_not_solve_the_board() {
    for limit in LEVELS {
        let mut hardest = Level::Easy;
        // A removal seldom needs a subset. The seed 44 does at the limit Hard.
        for seed in 40..60 {
            let (board, _) = Board::new(8, 7, 5, seed);
            let mut carver = Carver::new(&board.layout, &board.solution, limit);
            for &cell in &board.order {
                let removal = carver.remove(cell);
                assert!(removal.needed <= if removal.removed { limit } else { Level::Easy });
                hardest = hardest.max(removal.needed);
                if removal.needed > Level::Easy {
                    let below = LEVELS[removal.needed as usize - 1];
                    assert!(!solves(&board.layout, &carver.givens(), below), "{limit:?} seed {seed} cell {cell}");
                }
            }
        }
        assert_eq!(hardest, limit);
    }
}

#[test]
fn a_removed_cell_is_not_removed_twice() {
    let (board, _) = Board::new(5, 4, 5, 1);
    let mut carver = Carver::new(&board.layout, &board.solution, Level::Easy);
    assert!(carver.remove(0).removed);
    let again = carver.remove(0);
    assert!(!again.removed);
    assert_eq!(again.needed, Level::Easy);
}

#[test]
fn a_removal_over_the_budget_leaves_the_board_as_it_was() {
    let (board, _) = Board::new(11, 9, 5, 1);
    let mut carver = Carver::new(&board.layout, &board.solution, Level::Expert);
    let (first, rest) = board.order.split_at(50);
    for &cell in first {
        carver.remove(cell);
    }
    let mut refused = 0;
    for &cell in rest {
        let givens = carver.givens();
        // Enough to start the removal, too little to finish most of them.
        carver.set_budget(carver.work() + 3);
        if !carver.remove(cell).removed {
            refused += 1;
            assert_eq!(carver.givens(), givens);
        }
    }
    assert!(refused > 0);
    carver.set_budget(u64::MAX);
    assert_removals_match(&board, &mut carver, rest, Level::Expert, "after a stop");
}

#[test]
fn work_counts_up() {
    let (board, _) = Board::new(8, 7, 5, 1);
    let mut carver = Carver::new(&board.layout, &board.solution, Level::Expert);
    assert_eq!(carver.work(), 0);
    for &cell in &board.order {
        carver.remove(cell);
    }
    assert!(carver.work() > 0);
    let mut work = 5;
    grade(&board.layout, &carver.givens(), &mut work);
    assert!(work > 5);
}

#[test]
fn a_board_without_givens_grades_expert_and_unsolved() {
    let (board, _) = Board::new(5, 4, 5, 1);
    let grade = graded(&board.layout, &vec![0; 20]);
    assert_eq!((grade.level, grade.solved), (Level::Expert, false));
}

#[test]
fn a_board_that_breaks_a_rule_grades_expert_and_unsolved() {
    let (board, _) = Board::new(5, 4, 5, 1);
    let grade = graded(&board.layout, &vec![1; 20]);
    assert_eq!(grade, Grade { level: Level::Expert, solved: false, hard_steps: 0 });
}

// The expected values come from `solveByTechnique` of the TypeScript.
#[test]
fn the_grader_counts_the_hard_steps_of_the_typescript_grader() {
    // Subsets.
    #[rustfmt::skip]
    let region_of = [
        0, 0, 0, 1, 1, 2, 2,
        0, 0, 1, 1, 1, 2, 2,
        3, 3, 4, 4, 5, 5, 2,
        3, 3, 4, 4, 5, 5, 5,
        3, 6, 6, 7, 7, 7, 8,
        9, 6, 6, 10, 7, 7, 8,
        9, 9, 10, 10, 11, 12, 12,
        9, 9, 10, 10, 11, 12, 12,
    ];
    #[rustfmt::skip]
    let givens = [
        5, 0, 1, 0, 0, 5, 0,
        3, 0, 0, 0, 0, 0, 0,
        0, 5, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 0, 1, 0,
        3, 0, 0, 4, 0, 0, 0,
        0, 0, 0, 0, 0, 0, 0,
        2, 0, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 0, 3, 0,
    ];
    let want = Grade { level: Level::Hard, solved: true, hard_steps: 14 };
    assert_eq!(graded(&Layout::new(8, 7, &region_of), &givens), want);

    // Trial and error.
    #[rustfmt::skip]
    let region_of = [
        0, 1, 1, 1, 2, 2, 3,
        0, 1, 1, 4, 2, 2, 3,
        4, 4, 4, 4, 2, 3, 3,
        5, 6, 6, 6, 6, 6, 3,
        5, 7, 8, 9, 9, 10, 10,
        5, 7, 8, 9, 9, 10, 10,
        5, 7, 8, 9, 11, 11, 11,
        5, 7, 8, 8, 11, 11, 12,
    ];
    #[rustfmt::skip]
    let givens = [
        0, 0, 0, 0, 0, 0, 0,
        0, 4, 0, 3, 0, 0, 2,
        0, 0, 0, 0, 0, 0, 5,
        0, 0, 0, 0, 0, 0, 0,
        5, 0, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 0, 0, 1,
        0, 0, 0, 0, 0, 0, 0,
        1, 0, 0, 0, 0, 2, 0,
    ];
    let want = Grade { level: Level::Expert, solved: true, hard_steps: 32 };
    assert_eq!(graded(&Layout::new(8, 7, &region_of), &givens), want);

    // No technique finishes it.
    #[rustfmt::skip]
    let region_of = [
        0, 0, 0, 0, 1, 1, 2,
        0, 3, 3, 1, 1, 2, 2,
        3, 3, 4, 4, 4, 2, 2,
        3, 5, 4, 4, 6, 6, 6,
        5, 5, 5, 5, 7, 6, 6,
        8, 8, 8, 7, 7, 7, 9,
        10, 8, 8, 7, 11, 11, 9,
        10, 10, 10, 10, 11, 11, 11,
    ];
    #[rustfmt::skip]
    let givens = [
        5, 0, 0, 0, 0, 0, 0,
        2, 0, 0, 0, 0, 0, 4,
        0, 0, 0, 0, 0, 0, 3,
        3, 0, 0, 0, 0, 0, 0,
        2, 0, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 4, 0, 0,
        0, 0, 0, 0, 0, 0, 0,
        5, 0, 0, 0, 0, 2, 4,
    ];
    let want = Grade { level: Level::Expert, solved: false, hard_steps: 11 };
    assert_eq!(graded(&Layout::new(8, 7, &region_of), &givens), want);
}

// Run with `cargo test --release --test carve -- --ignored --nocapture`. The times depend on the PC.
#[test]
#[ignore = "prints times"]
fn print_carve_times() {
    for max in [5, 9] {
        for limit in LEVELS {
            let (mut total, mut worst) = (std::time::Duration::ZERO, std::time::Duration::ZERO);
            let mut work = 0;
            for seed in 0..5 {
                let (board, _) = Board::new(25, 25, max, seed);
                let start = std::time::Instant::now();
                let mut carver = Carver::new(&board.layout, &board.solution, limit);
                for &cell in &board.order {
                    carver.remove(cell);
                }
                let mut units = carver.work();
                grade(&board.layout, &carver.givens(), &mut units);
                total += start.elapsed();
                worst = worst.max(start.elapsed());
                work = work.max(units);
            }
            println!("25x25/{max} {limit:?}: mean {:?}, worst {worst:?}, work {work}", total / 5);
        }
    }
}
