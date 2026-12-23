import { loadGenerator } from './wasm.testkit'

it('reaches the Rust code', () => {
  expect(loadGenerator().tectonic_ping(41)).toBe(42)
})
