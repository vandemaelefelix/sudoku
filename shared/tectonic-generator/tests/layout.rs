use std::time::{Duration, Instant};
use tectonic_generator::{build_layout, check_layout, Filled};

#[test]
fn every_layout_is_valid_and_keeps_the_region_rules() {
    for (rows, cols) in [(2, 2), (5, 4), (8, 8), (11, 9), (2, 25), (16, 16), (25, 25)] {
        for max in if rows * cols <= 64 { 4..=9 } else { 5..=9 } {
            let (mut cells, mut regions) = (0, 0);
            for seed in 0..20 {
                let filled = build_layout(rows, cols, max, seed).expect("a layout");
                let sizes = check_layout(rows, cols, &filled)
                    .expect("connected regions, digits 1..size, no touching equals");
                assert!(sizes.iter().all(|&s| s <= max as usize));
                assert!(
                    sizes.iter().any(|&s| s == (max.min(rows * cols)) as usize),
                    "{rows}x{cols}/{max} seed {seed}"
                );
                cells += sizes.iter().sum::<usize>();
                regions += sizes.len();
            }
            if rows * cols >= 3 * max {
                assert!(cells * 100 >= regions * max as usize * 70, "{rows}x{cols}/{max}");
            }
        }
    }
}

#[test]
fn the_same_seed_gives_the_same_layout() {
    for max in [4, 5, 9] {
        assert_eq!(build_layout(8, 8, max, 7), build_layout(8, 8, max, 7));
        assert_ne!(build_layout(8, 8, max, 7), build_layout(8, 8, max, 8));
    }
}

#[test]
fn a_setting_outside_the_limits_gives_no_layout() {
    for (rows, cols, max) in [(1, 5, 5), (5, 26, 5), (5, 5, 3), (5, 5, 10), (9, 9, 4)] {
        assert_eq!(build_layout(rows, cols, max, 1), None, "{rows}x{cols}/{max}");
    }
}

#[test]
fn check_layout_refuses_a_broken_layout() {
    let check = |region_of: &[u32], solution: &[u8]| {
        check_layout(2, 3, &Filled { region_of: region_of.to_vec(), solution: solution.to_vec() })
    };
    let two = [0, 0, 1, 0, 0, 1];
    assert_eq!(check(&two, &[1, 3, 1, 2, 4, 2]), Some(vec![4, 2]));
    assert_eq!(check(&two, &[3, 1, 2, 2, 4, 1]), None, "touching equals");
    assert_eq!(check(&two, &[1, 3, 1, 2, 5, 2]), None, "a digit over the size");
    assert_eq!(check(&[0, 0, 2, 0, 0, 2], &[1, 3, 1, 2, 4, 2]), None, "a gap in the ids");
    assert_eq!(check(&[0, 1, 0, 1, 1, 1], &[1, 3, 2, 2, 4, 1]), None, "not connected");
}

#[test]
fn no_size_4_layout_is_common() {
    let mut count = std::collections::HashMap::new();
    for seed in 0..200 {
        *count.entry(build_layout(8, 8, 4, seed).expect("a layout").region_of).or_insert(0) += 1;
    }
    let most = count.values().max().unwrap();
    assert!(*most <= 20, "one layout came {most} times in 200 seeds");
}

// A new value here means that each seed now gives another puzzle, or that a target differs from the others.
#[test]
fn fixed_seeds_give_fixed_layouts() {
    let settings = [(5, 4, 4, 1), (8, 8, 4, 2), (9, 9, 5, 3), (11, 9, 7, 4), (16, 16, 9, 5)];
    let hashes = settings.map(|(rows, cols, max, seed)| {
        let filled = build_layout(rows, cols, max, seed).expect("a layout");
        let bytes = filled.region_of.iter().flat_map(|id| id.to_le_bytes()).chain(filled.solution);
        // FNV-1a. The hasher of the standard library can change between releases.
        bytes.fold(0xcbf2_9ce4_8422_2325_u64, |hash, byte| (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3))
    });
    let pinned = [
        17524723452571138833,
        7704344974007802389,
        14398508486951531652,
        2535536352160265809,
        18120724626903623401,
    ];
    assert_eq!(hashes, pinned);
}

// Run with `cargo test --release --test layout -- --ignored --nocapture`. The times depend on the PC.
#[test]
#[ignore = "prints times"]
fn print_layout_times() {
    for (rows, cols, max) in [(25, 25, 5), (25, 25, 9), (8, 8, 4)] {
        let times: Vec<Duration> = (0..20)
            .map(|seed| {
                let start = Instant::now();
                build_layout(rows, cols, max, seed).expect("a layout");
                start.elapsed()
            })
            .collect();
        let mean = times.iter().sum::<Duration>() / 20;
        println!("{rows}x{cols}/{max}: mean {mean:?}, worst {:?}", times.iter().max().unwrap());
    }
}
