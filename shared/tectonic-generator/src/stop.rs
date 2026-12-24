//! When one attempt must stop: at its work limit, or when the walk does not need it any more.

use std::sync::atomic::{AtomicU32, Ordering};

#[derive(Debug, Clone, Copy)]
pub(crate) struct Stop<'a> {
    pub(crate) limit: u64,
    /// The first index that the walk does not need, and the index of this attempt.
    cancel: Option<(&'a AtomicU32, u32)>,
}

impl<'a> Stop<'a> {
    pub(crate) const NEVER: Stop<'static> = Stop { limit: u64::MAX, cancel: None };

    pub(crate) fn attempt(end: &'a AtomicU32, index: u32) -> Self {
        Stop { limit: u64::MAX, cancel: Some((end, index)) }
    }

    pub(crate) fn at(self, limit: u64) -> Self {
        Stop { limit, ..self }
    }

    /// The end only moves down. So a cancelled attempt stays cancelled, and the walk drops its result.
    pub(crate) fn cancelled(&self) -> bool {
        self.cancel.is_some_and(|(end, index)| index >= end.load(Ordering::Relaxed))
    }

    pub(crate) fn hit(&self, work: u64) -> bool {
        work >= self.limit || self.cancelled()
    }
}
