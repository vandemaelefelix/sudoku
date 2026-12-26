mod carver;
mod ffi;
mod generate;
mod grade;
mod grid;
mod layout;
mod ranges;
mod rng;
mod stop;
mod topology;
mod walk;

pub use carver::{Carver, Removal};
pub use generate::{
    generate, generate_on_threads, generate_unadjusted, generate_with_limit, to_json, Puzzle, Request, ATTEMPT_LIMIT,
    MAX_ATTEMPTS, WORK_LIMIT,
};
pub use grade::{grade, Grade};
pub use layout::{build_layout, check_layout, Filled};
pub use ranges::step_range;
pub use topology::Layout;

/// The values are part of the C and JSON interfaces.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum Level {
    Easy = 0,
    Medium = 1,
    Hard = 2,
    Expert = 3,
}
