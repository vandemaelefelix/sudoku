mod carver;
mod ffi;
mod grade;
mod grid;
mod layout;
mod rng;
mod topology;

pub use carver::{Carver, Removal};
pub use grade::{grade, Grade};
pub use layout::{build_layout, check_layout, Filled};
pub use topology::Layout;

/// The values are part of the C and JSON interfaces.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum Level {
    Easy = 0,
    Medium = 1,
    Hard = 2,
    Expert = 3,
}

pub fn ping(n: u32) -> u32 {
    n + 1
}
