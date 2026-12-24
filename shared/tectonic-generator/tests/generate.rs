use tectonic_generator::{
    check_layout, generate, generate_unadjusted, generate_with_limit, grade, step_range, to_json, Filled, Layout,
    Level, Puzzle, Request, MAX_ATTEMPTS, WORK_LIMIT,
};

fn request(seed: u32, rows: u32, cols: u32, level: Level, max_region_size: u32) -> Request {
    Request { seed, rows, cols, level, max_region_size }
}

/// The number of solutions, up to 2.
fn solutions(puzzle: &Puzzle) -> u32 {
    let Request { rows, cols, .. } = puzzle.request;
    let cells = (rows * cols) as usize;
    let near = |a: usize, b: usize| {
        let (ar, ac, br, bc) = (a / cols as usize, a % cols as usize, b / cols as usize, b % cols as usize);
        a != b && (puzzle.region_of[a] == puzzle.region_of[b] || (ar.abs_diff(br) <= 1 && ac.abs_diff(bc) <= 1))
    };
    let peers: Vec<Vec<usize>> = (0..cells).map(|a| (0..cells).filter(|&b| near(a, b)).collect()).collect();
    let sizes: Vec<u8> =
        (0..cells).map(|a| puzzle.region_of.iter().filter(|&&id| id == puzzle.region_of[a]).count() as u8).collect();
    fn solve(board: &mut Vec<u8>, peers: &[Vec<usize>], sizes: &[u8]) -> u32 {
        let free = (0..board.len()).filter(|&cell| board[cell] == 0).map(|cell| {
            let digits: Vec<u8> =
                (1..=sizes[cell]).filter(|&digit| peers[cell].iter().all(|&peer| board[peer] != digit)).collect();
            (digits.len(), cell, digits)
        });
        let Some((_, cell, digits)) = free.min() else { return 1 };
        let mut count = 0;
        for digit in digits {
            board[cell] = digit;
            count += solve(board, peers, sizes);
            board[cell] = 0;
            if count > 1 {
                break;
            }
        }
        count
    }
    solve(&mut puzzle.givens.clone(), &peers, &sizes)
}

fn assert_valid(puzzle: &Puzzle) {
    let Request { rows, cols, max_region_size, level, .. } = puzzle.request;
    let filled = Filled { region_of: puzzle.region_of.clone(), solution: puzzle.solution.clone() };
    let sizes = check_layout(rows, cols, &filled).expect("a valid layout");
    assert!(sizes.iter().all(|&size| size <= max_region_size as usize));
    assert!(puzzle.givens.iter().zip(&puzzle.solution).all(|(&given, &digit)| given == 0 || given == digit));
    let graded = grade(&Layout::new(rows, cols, &puzzle.region_of), &puzzle.givens, &mut 0);
    assert!(graded.solved);
    assert_eq!((graded.level, graded.hard_steps), (puzzle.level, puzzle.hard_steps));
    assert!(puzzle.level <= level);
    assert!(puzzle.work > 0);
}

#[test]
fn the_same_request_gives_the_same_puzzle() {
    let wanted = request(7, 8, 7, Level::Expert, 5);
    let first = to_json(&generate(wanted).unwrap());
    assert_eq!(first, to_json(&generate(wanted).unwrap()));
    assert_ne!(first, to_json(&generate(Request { seed: 8, ..wanted }).unwrap()));
}

#[test]
fn a_puzzle_has_one_solution_and_its_reported_grade() {
    for level in [Level::Easy, Level::Medium, Level::Hard, Level::Expert] {
        for (rows, cols, max) in [(5, 4, 5), (8, 7, 4), (11, 9, 6)] {
            for seed in 0..3 {
                let puzzle = generate(request(seed, rows, cols, level, max)).unwrap();
                assert_valid(&puzzle);
                assert_eq!(solutions(&puzzle), 1, "{:?}", puzzle.request);
            }
        }
    }
}

#[test]
fn the_json_holds_the_grade_the_layout_and_the_digits() {
    let puzzle = generate(request(1, 2, 2, Level::Easy, 4)).unwrap();
    let list = |items: &[u8]| items.iter().map(u8::to_string).collect::<Vec<_>>().join(",");
    let want = format!(
        r#"{{"level":0,"hardSteps":0,"regionOf":[0,0,0,0],"givens":[{}],"solution":[{}]}}"#,
        list(&puzzle.givens),
        list(&puzzle.solution),
    );
    assert_eq!(to_json(&puzzle), want);
}

#[test]
fn a_work_limit_keeps_the_first_complete_puzzle() {
    let wanted = request(5, 16, 16, Level::Hard, 6);
    let limited = generate_with_limit(wanted, 1, MAX_ATTEMPTS).unwrap();
    assert_valid(&limited);
    // No patch, no second attempt: the attempt count changes nothing.
    assert_eq!(limited, generate_with_limit(wanted, 1, 1).unwrap());
    assert!(limited.level < Level::Hard);
    assert!(limited.work < generate(wanted).unwrap().work);
}

#[test]
fn a_work_limit_stops_the_later_attempts() {
    // No 2 x 2 puzzle is Hard, so the search would use every attempt.
    let wanted = request(0, 2, 2, Level::Hard, 4);
    let all = generate(wanted).unwrap();
    let limited = generate_with_limit(wanted, all.work / 4, MAX_ATTEMPTS).unwrap();
    assert!(limited.work < all.work / 2, "{} of {}", limited.work, all.work);
}

// The first attempt of each request has the level, but not the range.
#[test]
fn a_level_hit_outside_the_range_does_not_end_the_search() {
    for wanted in [request(3, 5, 4, Level::Medium, 5), request(0, 8, 8, Level::Expert, 4)] {
        let (low, high) = step_range(wanted.level, wanted.max_region_size).unwrap();
        let cells = u64::from(wanted.rows * wanted.cols);
        let in_range = |puzzle: &Puzzle| {
            (u64::from(low) * cells..=u64::from(high) * cells).contains(&(u64::from(puzzle.hard_steps) * 10_000))
        };
        let first = generate_with_limit(wanted, WORK_LIMIT, 1).unwrap();
        assert!(first.level == wanted.level && !in_range(&first), "{wanted:?}");
        let found = generate(wanted).unwrap();
        assert!(found.level == wanted.level && in_range(&found), "{wanted:?}");
        assert!(found.work > first.work);
    }
}

#[test]
fn medium_at_8x7_hits_the_level_and_the_range() {
    let puzzles: Vec<Puzzle> = (0..12).map(|seed| generate(request(seed, 8, 7, Level::Medium, 5)).unwrap()).collect();
    let (low, high) = step_range(Level::Medium, 5).unwrap();
    let levels = puzzles.iter().filter(|puzzle| puzzle.level == Level::Medium);
    let in_range = levels.clone().filter(|puzzle| {
        let steps = u64::from(puzzle.hard_steps) * 10_000;
        (u64::from(low) * 56..=u64::from(high) * 56).contains(&steps)
    });
    assert!(levels.count() >= 10);
    assert!(in_range.count() >= 8);
}

fn given_count(puzzle: &Puzzle) -> usize {
    puzzle.givens.iter().filter(|&&digit| digit != 0).count()
}

// At this work limit, the budget ends inside a patch.
#[test]
fn a_work_limit_inside_a_patch_does_not_make_the_puzzle_worse() {
    for wanted in [request(12, 16, 16, Level::Expert, 9), request(11, 11, 9, Level::Expert, 9)] {
        let first_pass = generate_with_limit(wanted, 1, 1).unwrap();
        let limited = generate_with_limit(wanted, 30_000, 1).unwrap();
        assert_valid(&limited);
        assert_eq!(limited.level, first_pass.level, "{wanted:?}");
        assert_eq!(given_count(&limited), given_count(&first_pass), "{wanted:?}");
    }
}

// No 5 x 4 puzzle with region size 4 is Hard here, so every patch fails.
#[test]
fn patches_without_the_level_leave_the_givens_of_the_first_pass() {
    for seed in 0..8 {
        let wanted = request(seed, 5, 4, Level::Hard, 4);
        let first_pass = generate_with_limit(wanted, 1, 1).unwrap();
        let patched = generate_with_limit(wanted, u64::MAX, 1).unwrap();
        assert_eq!(patched.givens, first_pass.givens, "seed {seed}");
    }
}

#[test]
fn the_adjustment_adds_no_given_that_gains_nothing() {
    let wanted = request(3, 8, 7, Level::Hard, 9);
    let (carved, adjusted) = (generate_unadjusted(wanted).unwrap(), generate(wanted).unwrap());
    // Both are the same attempt.
    assert_eq!(adjusted.region_of, carved.region_of);
    assert_eq!(adjusted.hard_steps, carved.hard_steps);
    assert_eq!(given_count(&adjusted), given_count(&carved));

    // One hard step less brings this puzzle into its range. A few givens do that.
    let wanted = request(1, 11, 9, Level::Hard, 9);
    let (carved, adjusted) = (generate_unadjusted(wanted).unwrap(), generate(wanted).unwrap());
    assert_eq!(adjusted.region_of, carved.region_of);
    assert_ne!(adjusted.hard_steps, carved.hard_steps);
    assert!(given_count(&adjusted) <= given_count(&carved) + 10, "{}", given_count(&adjusted));
}

// A grade that runs every trial again after each step needs about 3 000 000 units for this puzzle.
#[test]
fn the_grade_does_not_repeat_the_trials_that_failed() {
    let puzzle = generate_unadjusted(request(3810, 21, 22, Level::Expert, 5)).unwrap();
    let mut work = 0;
    let graded = grade(&Layout::new(21, 22, &puzzle.region_of), &puzzle.givens, &mut work);
    assert_eq!((graded.level, graded.hard_steps), (puzzle.level, puzzle.hard_steps));
    assert!(work < 1_000_000, "{work}");
}

#[test]
fn a_level_that_does_not_exist_gives_the_nearest_one() {
    let puzzle = generate(request(1, 2, 2, Level::Medium, 4)).unwrap();
    assert_eq!(puzzle.level, Level::Easy);
    assert_valid(&puzzle);
}

#[test]
fn bad_input_gives_no_puzzle() {
    for (rows, cols, max) in [(1, 5, 5), (26, 5, 5), (5, 26, 5), (9, 9, 4), (5, 4, 3), (5, 4, 10)] {
        assert_eq!(generate(request(1, rows, cols, Level::Easy, max)), None, "{rows}x{cols}/{max}");
    }
}

// Run with `cargo test --release --test generate -- --ignored --nocapture`. The times depend on the PC.
#[test]
#[ignore = "prints hit rates and times"]
fn print_hit_rates_and_times() {
    for (rows, cols) in [(8, 7), (11, 9), (16, 16), (25, 25)] {
        for max in [5, 9] {
            for level in [Level::Easy, Level::Medium, Level::Hard, Level::Expert] {
                let (mut levels, mut ranges, mut work) = (0, 0, 0);
                let (mut total, mut worst) = (std::time::Duration::ZERO, std::time::Duration::ZERO);
                for seed in 0..12 {
                    let start = std::time::Instant::now();
                    let puzzle = generate(request(seed, rows, cols, level, max)).unwrap();
                    total += start.elapsed();
                    worst = worst.max(start.elapsed());
                    work = work.max(puzzle.work);
                    if puzzle.level == level {
                        levels += 1;
                        let steps = u64::from(puzzle.hard_steps) * 10_000;
                        let cells = u64::from(rows * cols);
                        ranges += u32::from(step_range(level, max).is_none_or(|(low, high)| {
                            (u64::from(low) * cells..=u64::from(high) * cells).contains(&steps)
                        }));
                    }
                }
                println!(
                    "{rows}x{cols}/{max} {level:?}: level {levels}, range {ranges}, mean {:?}, worst {worst:?}, work {work}",
                    total / 12
                );
            }
        }
    }
}

// The phone and the iOS Simulator assert the same file, so a target that differs from a PC shows.
#[test]
fn the_fixed_requests_give_the_fixed_puzzles() {
    let file = include_str!("../../../mobile/modules/tectonic-generator/hashes.json");
    let compact: String = file.chars().filter(|c| !c.is_whitespace()).collect();
    let entries: Vec<&str> = compact.split('{').skip(1).collect();
    assert_eq!(entries.len(), 20);
    for entry in entries {
        let field = |name: &str| {
            let rest = entry.split(&format!("\"{name}\":")).nth(1).expect(name);
            rest.split([',', '}']).next().expect(name).trim_matches('"')
        };
        let number = |name: &str| field(name).parse::<u32>().expect(name);
        let level = [Level::Easy, Level::Medium, Level::Hard, Level::Expert][number("level") as usize];
        let wanted = request(number("seed"), number("rows"), number("cols"), level, number("maxRegionSize"));
        let json = to_json(&generate(wanted).unwrap());
        assert_eq!(sha256(json.as_bytes()), field("sha256"), "{wanted:?}");
    }
}

/// SHA-256 as in FIPS 180-4, in hexadecimal. The crate has no dependencies, so the test brings its own.
fn sha256(data: &[u8]) -> String {
    let primes: Vec<u64> = (2..).filter(|n| (2..*n).all(|d| n % d != 0)).take(64).collect();
    // The first 32 bits of the fractions of the square and cube roots of the first primes.
    let root = |prime: u64, power: f64| ((prime as f64).powf(power).fract() * 4_294_967_296.0) as u32;
    let mut hash: [u32; 8] = std::array::from_fn(|i| root(primes[i], 1.0 / 2.0));
    let constants: Vec<u32> = primes.iter().map(|&prime| root(prime, 1.0 / 3.0)).collect();
    let mut bytes = data.to_vec();
    bytes.push(0x80);
    bytes.resize((bytes.len() + 8).next_multiple_of(64) - 8, 0);
    bytes.extend((data.len() as u64 * 8).to_be_bytes());
    for block in bytes.chunks(64) {
        let mut words = [0u32; 64];
        for (word, four) in words.iter_mut().zip(block.chunks(4)) {
            *word = u32::from_be_bytes(four.try_into().expect("four bytes"));
        }
        for i in 16..64 {
            let (a, b) = (words[i - 15], words[i - 2]);
            let low = a.rotate_right(7) ^ a.rotate_right(18) ^ (a >> 3);
            let high = b.rotate_right(17) ^ b.rotate_right(19) ^ (b >> 10);
            words[i] = words[i - 16].wrapping_add(low).wrapping_add(words[i - 7]).wrapping_add(high);
        }
        let mut s = hash;
        for (&constant, &word) in constants.iter().zip(&words) {
            let choice = (s[4] & s[5]) ^ (!s[4] & s[6]);
            let majority = (s[0] & s[1]) ^ (s[0] & s[2]) ^ (s[1] & s[2]);
            let sum1 = s[4].rotate_right(6) ^ s[4].rotate_right(11) ^ s[4].rotate_right(25);
            let sum0 = s[0].rotate_right(2) ^ s[0].rotate_right(13) ^ s[0].rotate_right(22);
            let first = s[7].wrapping_add(sum1).wrapping_add(choice).wrapping_add(constant).wrapping_add(word);
            s.rotate_right(1);
            s[4] = s[4].wrapping_add(first);
            s[0] = first.wrapping_add(sum0).wrapping_add(majority);
        }
        for (total, part) in hash.iter_mut().zip(s) {
            *total = total.wrapping_add(part);
        }
    }
    hash.iter().map(|word| format!("{word:08x}")).collect()
}
