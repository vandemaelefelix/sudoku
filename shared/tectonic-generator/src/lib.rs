mod ffi;
mod grid;
mod layout;
mod rng;

pub use layout::{build_layout, check_layout, Filled};

pub fn ping(n: u32) -> u32 {
    n + 1
}
