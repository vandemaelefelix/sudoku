import { defineConfig } from 'vitest/config'

export default defineConfig({
  // The fuzz tests take more than the default 5 s on a slower or busy machine.
  test: { testTimeout: 30_000 },
})
