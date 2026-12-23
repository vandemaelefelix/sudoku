// Core has no Node types, so the file declares `process`.
declare const process: { env: Record<string, string | undefined> }

// A test with a time limit fails on a busy machine. It runs with `just test-speed` and before production (ADR-010).
export const SPEED_TESTS = Boolean(process.env.SPEED_TESTS)
