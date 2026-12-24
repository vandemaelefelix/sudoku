/// Mulberry32 as in `common/random.ts`: the same seed gives the same sequence on every target.
pub(crate) struct Rng(u32);

impl Rng {
    pub(crate) fn new(seed: u32) -> Self {
        Rng(seed)
    }

    /// Each attempt of a seed has its own sequence, so that attempts can run in any order. Attempt 0 has the sequence
    /// of the seed. The others start at splitmix64 of the seed and the index.
    pub(crate) fn for_attempt(seed: u32, index: u32) -> Self {
        if index == 0 {
            return Rng(seed);
        }
        let mut z = (u64::from(seed) << 32 | u64::from(index)).wrapping_add(0x9e37_79b9_7f4a_7c15);
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        Rng((z ^ (z >> 31)) as u32)
    }

    fn next(&mut self) -> u32 {
        self.0 = self.0.wrapping_add(0x6d2b_79f5);
        let mut t = self.0;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        t ^ (t >> 14)
    }

    /// A number from 0 to `n - 1`. It is `floor(random() * n)` of the TypeScript, without floats.
    pub(crate) fn below(&mut self, n: u32) -> u32 {
        ((u64::from(self.next()) * u64::from(n)) >> 32) as u32
    }

    /// Fisher-Yates, in place.
    pub(crate) fn shuffle<T>(&mut self, items: &mut [T]) {
        for i in (1..items.len()).rev() {
            items.swap(i, self.below(i as u32 + 1) as usize);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::Rng;

    #[test]
    fn gives_the_sequence_of_the_typescript_generator() {
        for (seed, raw, below) in [
            (1, [2_693_262_067, 11_749_833, 2_265_367_787, 4_213_581_821], [391, 1, 329, 613, 605, 175]),
            (u32::MAX, [3_850_105_811, 813_802_916, 3_073_704_848, 4_054_706_436], [560, 118, 447, 590, 528, 336]),
        ] {
            let mut rng = Rng::new(seed);
            assert_eq!(raw, [(); 4].map(|()| rng.next()));
            let mut rng = Rng::new(seed);
            assert_eq!(below, [(); 6].map(|()| rng.below(625)));
        }
    }
}
