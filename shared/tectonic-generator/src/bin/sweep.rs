//! Measures the targets of ADR-038. It needs no device, but `time` also runs on a phone.
//!
//! `sweep all` runs every setting with 12 seeds and prints one CSV line for each. A setting that misses with them runs
//! with more, up to 100. A level without a hit also runs 100 single attempts without a work limit, to see if it exists.
//! It runs one setting on each core, so each puzzle has one thread. The thread count does not change a puzzle.
//!
//! `sweep time [--limit N] [--first N] [--seeds N] [--threads N] [--per-seed] rows cols max level ...` times settings,
//! one puzzle at a time, with the threads of the app. `--first` is the first seed. Without settings, it reads them from the input, one on each line.

use std::io::BufRead;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Instant;

use tectonic_generator::{
    generate_on_threads, generate_with_limit, step_range, Level, Puzzle, Request, MAX_ATTEMPTS, WORK_LIMIT,
};

const LEVELS: [Level; 4] = [Level::Easy, Level::Medium, Level::Hard, Level::Expert];

/// The seeds of the first run of a setting, and of a setting that misses with them.
const FEW_SEEDS: u32 = 12;
const MANY_SEEDS: u32 = 100;
/// A setting that cannot pass any more stops here, so the CSV line can hold fewer than 100 seeds.
const ENOUGH_SEEDS: u32 = 30;

#[derive(Clone, Copy)]
struct Setting {
    rows: u32,
    cols: u32,
    max: u32,
    level: Level,
}

impl Setting {
    fn request(self, seed: u32) -> Request {
        let Setting { rows, cols, max, level } = self;
        Request { seed, rows, cols, level, max_region_size: max }
    }

    fn generate_with(self, seed: u32, limit: u64, attempts: u32) -> Puzzle {
        generate_on_threads(self.request(seed), limit, attempts, 1).expect("a puzzle")
    }

    fn in_range(self, puzzle: &Puzzle) -> bool {
        let cells = u64::from(self.rows * self.cols);
        step_range(self.level, self.max).is_none_or(|(low, high)| {
            (u64::from(low) * cells..=u64::from(high) * cells).contains(&(u64::from(puzzle.hard_steps) * 10_000))
        })
    }
}

#[derive(Default)]
struct Hits {
    seeds: u32,
    level: u32,
    range: u32,
    work: u64,
}

impl Hits {
    fn add(&mut self, setting: Setting, puzzle: &Puzzle) {
        self.seeds += 1;
        self.work = self.work.max(puzzle.work);
        if puzzle.level == setting.level {
            self.level += 1;
            self.range += u32::from(setting.in_range(puzzle));
        }
    }

    /// 10 of 12 level hits and 8 of 12 range hits, or 83 and 67 of 100.
    fn passes(&self) -> bool {
        match self.seeds {
            FEW_SEEDS => self.level >= 10 && self.range >= 8,
            MANY_SEEDS => self.level >= 83 && self.range >= 67,
            _ => false,
        }
    }

    /// True when even a hit of every seed that is left does not reach the bar of 100 seeds.
    fn cannot_pass(&self) -> bool {
        self.seeds - self.level > MANY_SEEDS - 83 || self.seeds - self.range > MANY_SEEDS - 67
    }
}

/// The CSV line of one setting: rows, cols, max, level, seeds, level hits, range hits, the largest work in thousands,
/// and the result: `pass`, `miss`, or `none` for a level without a hit.
fn measure(setting: Setting) -> String {
    let mut hits = Hits::default();
    while hits.seeds < FEW_SEEDS {
        hits.add(setting, &setting.generate_with(hits.seeds, WORK_LIMIT, MAX_ATTEMPTS));
    }
    if !hits.passes() {
        while hits.seeds < MANY_SEEDS && !(hits.seeds >= ENOUGH_SEEDS && hits.cannot_pass()) {
            hits.add(setting, &setting.generate_with(hits.seeds, WORK_LIMIT, MAX_ATTEMPTS));
        }
    }
    // One attempt without a work limit for each seed. All attempts would take hours for a level that does not exist.
    let none =
        hits.level == 0 && !(0..MANY_SEEDS).any(|seed| setting.generate_with(seed, u64::MAX, 1).level == setting.level);
    let result = if none {
        "none"
    } else if hits.passes() {
        "pass"
    } else {
        "miss"
    };
    let Setting { rows, cols, max, level } = setting;
    let work = hits.work.div_ceil(1000);
    format!("{rows},{cols},{max},{},{},{},{},{work},{result}", level as u32, hits.seeds, hits.level, hits.range)
}

fn every_setting() -> Vec<Setting> {
    let mut settings = Vec::new();
    for rows in 2..=25 {
        for cols in 2..=25 {
            // Over 64 cells, the maximum region size starts at 5.
            let first = if rows * cols <= 64 { 4 } else { 5 };
            for max in first..=9 {
                settings.extend(LEVELS.map(|level| Setting { rows, cols, max, level }));
            }
        }
    }
    settings
}

/// Prints each line when its setting is done, so that a long run can stop early. Sort the lines after the run.
fn sweep(settings: &[Setting]) {
    println!("rows,cols,max,level,seeds,levelHits,rangeHits,kiloWork,result");
    let next = AtomicUsize::new(0);
    std::thread::scope(|scope| {
        for _ in 0..std::thread::available_parallelism().map_or(1, |n| n.get()) {
            scope.spawn(|| {
                while let Some(&setting) = settings.get(next.fetch_add(1, Ordering::Relaxed)) {
                    println!("{}", measure(setting));
                }
            });
        }
    });
}

fn parse(fields: &[String]) -> Vec<Setting> {
    let numbers: Vec<u32> = fields.iter().map(|field| field.parse().expect("a number")).collect();
    numbers.chunks(4).map(|s| Setting { rows: s[0], cols: s[1], max: s[2], level: LEVELS[s[3] as usize] }).collect()
}

/// The settings of the input, as `rows cols max level`.
fn read_settings() -> Vec<Setting> {
    let lines = std::io::stdin().lock().lines().map(|line| line.expect("a line"));
    lines.flat_map(|line| parse(&line.split_whitespace().map(String::from).collect::<Vec<_>>())).collect()
}

fn time(mut args: Vec<String>) {
    let mut take = |name: &str| {
        let at = args.iter().position(|arg| arg == name)?;
        args.remove(at);
        Some(args.remove(at).parse::<u64>().expect("a number"))
    };
    let limit = take("--limit").unwrap_or(WORK_LIMIT);
    let seeds = take("--seeds").map_or(FEW_SEEDS, |seeds| seeds as u32);
    let first = take("--first").map_or(0, |first| first as u32);
    let threads = take("--threads");
    let per_seed = args.iter().position(|arg| arg == "--per-seed").map(|at| args.remove(at)).is_some();
    let settings = if args.is_empty() { read_settings() } else { parse(&args) };
    println!("rows,cols,max,level,seeds,levelHits,rangeHits,meanMs,worstMs,worstSeed,worstKiloWork,kiloWork");
    for setting in settings {
        let mut hits = Hits::default();
        let (mut total, mut worst, mut worst_seed, mut worst_work) = (0.0, 0.0, 0, 0);
        for seed in (first..=u32::MAX).take(seeds as usize) {
            let start = Instant::now();
            let request = setting.request(seed);
            let puzzle = match threads {
                Some(threads) => generate_on_threads(request, limit, MAX_ATTEMPTS, threads as usize),
                None => generate_with_limit(request, limit, MAX_ATTEMPTS),
            }
            .expect("a puzzle");
            let ms = start.elapsed().as_secs_f64() * 1000.0;
            hits.add(setting, &puzzle);
            total += ms;
            if ms > worst {
                (worst, worst_seed, worst_work) = (ms, seed, puzzle.work);
            }
            if per_seed {
                eprintln!("seed,{seed},{ms:.1},{}", puzzle.work);
            }
        }
        let Setting { rows, cols, max, level } = setting;
        println!(
            "{rows},{cols},{max},{},{seeds},{},{},{:.0},{worst:.0},{worst_seed},{},{}",
            level as u32,
            hits.level,
            hits.range,
            total / f64::from(seeds),
            worst_work.div_ceil(1000),
            hits.work.div_ceil(1000),
        );
    }
}

fn main() {
    let mut args: Vec<String> = std::env::args().skip(1).collect();
    match args.first().map(String::as_str) {
        Some("all") => sweep(&every_setting()),
        Some("time") => time(args.split_off(1)),
        _ => eprintln!(
            "usage: sweep all | sweep time [--limit N] [--first N] [--seeds N] [--threads N] [--per-seed] rows cols max level"
        ),
    }
}
