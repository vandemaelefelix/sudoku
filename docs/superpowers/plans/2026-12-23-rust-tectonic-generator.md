# Rust Tectonic Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

Agent-written. The spec is `docs/superpowers/specs/2026-12-23-rust-tectonic-generator-design.md`.

**Goal:** Generate Tectonic puzzles in Rust, so that every setting takes at most 2 s on the reference phone.

**Architecture:** One dependency-free crate `shared/tectonic-generator` holds the generator. A local Expo module
(`mobile/modules/tectonic-generator`) calls it off the JS thread. Tests on a PC load the same crate as WebAssembly.

**Tech stack:** Rust stable, `jni` (Android only), Expo Modules API, `wasm32-unknown-unknown`, Jest, Vitest.

**This plan gives full code for the glue and the tests. It gives contracts, not full code, for the algorithms.** Their
sources are in the repository: the TypeScript in `shared/core/src/tectonic/` and `docs/research/2026-12-23-tectonic-generator-performance/`.

## Branch note (issue #477)

The branch starts from `develop`. The work of PR #475 (incremental carver, hard-step ranges, patches) is **not** on it.
Read those sources with `git show 973559a3:shared/core/src/tectonic/<file>`: `generator.ts`, `carver*.ts`, `stepRanges.ts`,
`carver.test.ts`, `generator.test.ts`. `grade.ts` needs the `hardSteps` change of that commit (Task 3). Task 5 deletes only
the files that exist on the branch. Task 0 is done. The developer approved commits, and the Task 1 gate passes without a
pause when the Android build works. Do not push.

## Global constraints

- Obey every `SUD-xx` constraint. `@sudoku/core` does no I/O. Do not add WebAssembly or native code to it.
- Every setting: rows and cols 2 to 25, maximum region size 4 to 9 (from 5 over 64 cells), four levels.
- At most 2 s on the OnePlus 6T, slowest of 12 seeds.
- A level that exists (reached at least once in 100 seeds without a work limit): at least 10 of 12 level hits and 8 of 12 range hits.
  A setting that misses with 12 seeds gets 100 seeds. It passes with at least 83 level hits and 67 range hits.
- Each puzzle has at least one region of `min(maxRegionSize, rows * cols)` cells. Smaller regions occur, down to 1.
- Over many puzzles, the average region has at least 70 % of the maximum region size. This applies to grids with at
  least 3 times that many cells.
- Each puzzle has one solution. The same input gives the same puzzle on Android, iOS and WebAssembly. No clocks, no hash order.
- A work limit that stops the search returns the best puzzle with its real level.
- iOS must build. The developer tests it on a Mac.
- Read the Expo docs of SDK 57 before you use an Expo API (`mobile/AGENTS.md`). Import the module as `@modules/tectonic-generator`.
- A missed target follows the order in the spec. Ask the developer before steps 2 to 4.
- Commit only when the developer asks. The commit steps below name the message to use.
- Do not run `gradlew --stop` or `adb kill-server`: other sessions build on this PC and use the phone.

## Interfaces (all tasks use these)

```rust
// shared/tectonic-generator/src/lib.rs
pub enum Level { Easy = 0, Medium = 1, Hard = 2, Expert = 3 }
pub struct Request { pub seed: u32, pub rows: u32, pub cols: u32, pub level: Level, pub max_region_size: u32 }
pub struct Puzzle { pub request: Request, pub level: Level, pub hard_steps: u32, pub region_of: Vec<u32>, pub givens: Vec<u8>, pub solution: Vec<u8>, pub work: u64 }
pub fn generate(request: Request) -> Option<Puzzle>   // generate_with_limit(request, WORK_LIMIT, MAX_ATTEMPTS)
pub fn generate_with_limit(request: Request, work_limit: u64, max_attempts: u32) -> Option<Puzzle>  // None: bad input, or no layout
pub fn generate_on_threads(request: Request, work_limit: u64, max_attempts: u32, threads: usize) -> Option<Puzzle>
pub const MAX_ATTEMPTS: u32 = 100_000;
pub fn to_json(puzzle: &Puzzle) -> String
pub struct Filled { pub region_of: Vec<u32>, pub solution: Vec<u8> }
pub fn build_layout(rows: u32, cols: u32, max_region_size: u32, seed: u32) -> Option<Filled>
pub fn check_layout(rows: u32, cols: u32, filled: &Filled) -> Option<Vec<usize>>  // the region sizes, None if invalid
pub const WORK_LIMIT: u64   // units of all attempts together: 2_000_000
pub const ATTEMPT_LIMIT: u64   // units of one attempt: 900_000
```

```ts
// mobile/modules/tectonic-generator/index.ts
export function generateTectonic(seed: number, rows: number, cols: number, level: Level,
  options?: { maxRegionSize?: number }): Promise<TectonicGeneratedPuzzle & { hardSteps: number }>
```

`TectonicGeneratedPuzzle` keeps its present shape: `seed, rows, cols, maxRegionSize, requested, level, layout, givens, solution`.
JSON from Rust: `{"level":2,"hardSteps":7,"regionOf":[..],"givens":[..],"solution":[..]}`.
An omitted `maxRegionSize` is `defaultTectonicMaxRegionSize(rows, cols)`. `seed` is 0 to 2147483647. A bad input throws a `RangeError`.
The types `TectonicGeneratedPuzzle` and `TectonicGenerateOptions` move to `shared/core/src/tectonic/generated.ts`. Core keeps exporting them.

**Work.** One counter covers layout, carver, trial and grade. Each placed cell of a layout, each removal, each `derive`
and each trial of the carver is one unit. Each step, trial and pass of singles of `grade` is 10 units.
The carver checks the counter inside a removal. A removal over the budget is refused, and the board stays as it was.
The carve keeps one fifth of the limit of one attempt free for the grade.
The work limit stops the search for a better puzzle. The first complete puzzle always finishes.
ADR-038 decision 11 holds the rules for the attempts and the threads.

---

### Task 0: Start

**Files:** none in the code.

- [ ] Show the developer the draft issue below. Create it only after approval.
  Title: `Generate Tectonic puzzles in Rust`. Labels: `type: feature`, `area: core`, `priority: high`, milestone of #300.
  Acceptance criteria: the global constraints above, as a checklist.
- [ ] Rename the branch: `git branch -m feature/<issue>-rust-tectonic-generator`.
- [ ] Ask the developer to commit the uncommitted docs. Then merge `origin/develop` (it has the loading overlay of #474). Run `just setup`.
- [ ] Read #476 (faster native builds). If it is merged, use its build recipes in Tasks 1 and 6.
- [ ] Write `docs/architecture/adr/adr-038-rust-tectonic-generator.md` (037 is taken), status `Proposed`, from the spec. Alternatives:
  TypeScript speed-ups, a puzzle bank, a pool, `uniffi-bindgen-react-native`. Add its line to `00-DECISIONS.md` and
  `09-architecture-decisions.md`. Add `shared/tectonic-generator` to the layout in an ADR-029 amendment.

### Task 1: Prove the bridge (stop here if it fails)

**Files:**
- Create: `shared/tectonic-generator/{Cargo.toml,src/lib.rs,src/ffi.rs,build-wasm.mjs}`
- Create: `mobile/modules/tectonic-generator/{expo-module.config.json,index.ts,wasm.testkit.ts,wasm.test.ts}`
- Create: `mobile/modules/tectonic-generator/android/{build.gradle,src/main/java/expo/modules/tectonicgenerator/TectonicGeneratorModule.kt}`
- Create: `mobile/modules/tectonic-generator/ios/{TectonicGenerator.podspec,TectonicGeneratorModule.swift,tectonic_generator.h,build-rust.sh}`
- Create: `mobile/modules/tectonic-generator/native.ts`
- Modify: `justfile` (recipes `build-generator` and `build-generator-ios`), `.gitignore`, `mobile/jest.setup.ts`,
  `.github/actions/{ts-checks,ios-simulator-build}/action.yml`, `.github/workflows/{ios-simulator,e2e}.yml`

**Produces:** `ping(n)` returns `n + 1` through all three routes. Later tasks replace `ping` with `generate`.

- [ ] Write `Cargo.toml`:

```toml
[package]
name = "tectonic-generator"
version = "0.1.0"
edition = "2021"

[lib]
crate-type = ["rlib", "cdylib"]

[target.'cfg(target_os = "android")'.dependencies]
jni = "0.21"

[profile.release]
opt-level = 3
lto = true
codegen-units = 1
```

- [ ] Write `src/lib.rs` and `src/ffi.rs`:

```rust
// lib.rs
mod ffi;
pub fn ping(n: u32) -> u32 { n + 1 }
```

```rust
// ffi.rs: one C entry for iOS and WebAssembly, one JNI entry for Android.
// From Task 4, each entry wraps the call in std::panic::catch_unwind and returns null, so that a panic reaches onFailed.
#[no_mangle]
pub extern "C" fn tectonic_ping(n: u32) -> u32 { crate::ping(n) }

#[cfg(target_os = "android")]
#[no_mangle]
pub extern "system" fn Java_expo_modules_tectonicgenerator_TectonicGeneratorModule_nativePing(
    _env: jni::JNIEnv, _this: jni::objects::JObject, n: jni::sys::jint,
) -> jni::sys::jint {
    crate::ping(n as u32) as jni::sys::jint
}
```

- [ ] Write `build-wasm.mjs`:

```js
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
execFileSync('cargo', ['build', '--release', '--target', 'wasm32-unknown-unknown'], { cwd: root, stdio: 'inherit' })
mkdirSync(`${root}dist`, { recursive: true })
copyFileSync(`${root}target/wasm32-unknown-unknown/release/tectonic_generator.wasm`, `${root}dist/tectonic_generator.wasm`)
```

- [ ] Write the failing test `wasm.test.ts`, then run `pnpm --filter mobile exec jest modules/tectonic-generator`. Expect: cannot find `./wasm.testkit`.
  Jest must collect `modules/`: check `roots` in `mobile/package.json`.

```ts
import { loadGenerator } from './wasm.testkit'

it('reaches the Rust code', () => {
  expect(loadGenerator().tectonic_ping(41)).toBe(42)
})
```

- [ ] Write `wasm.testkit.ts`, run `node shared/tectonic-generator/build-wasm.mjs`, run the test again. Expect: PASS.

```ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

type Exports = { tectonic_ping(n: number): number; memory: { buffer: ArrayBuffer } }

export function loadGenerator(): Exports {
  const file = join(__dirname, '../../../shared/tectonic-generator/dist/tectonic_generator.wasm')
  return new WebAssembly.Instance(new WebAssembly.Module(readFileSync(file)), {}).exports as unknown as Exports
}
```

- [ ] Write the Android module, `android/build.gradle`:

```gradle
plugins {
  id 'com.android.library'
  id 'expo-module-gradle-plugin'
}

group = 'expo.modules.tectonicgenerator'
version = '1.0.0'

android {
  namespace "expo.modules.tectonicgenerator"
  defaultConfig { versionCode 1; versionName "1.0.0" }
}

def crate = file("$projectDir/../../../../shared/tectonic-generator")
def targets = ['arm64-v8a': 'aarch64-linux-android', 'armeabi-v7a': 'armv7-linux-androideabi',
               'x86': 'i686-linux-android', 'x86_64': 'x86_64-linux-android']
def abis = (findProperty('reactNativeArchitectures') ?: targets.keySet().join(',')).split(',')
def windows = System.getProperty('os.name').startsWith('Windows')
def host = windows ? 'windows-x86_64' : (System.getProperty('os.name').startsWith('Mac') ? 'darwin-x86_64' : 'linux-x86_64')

abis.each { abi ->
  def target = targets[abi]
  def clang = target == 'armv7-linux-androideabi' ? 'armv7a-linux-androideabi24-clang' : "${target}24-clang"
  def cargo = tasks.register("cargoBuild_${abi}", Exec) {
    workingDir crate
    environment "CARGO_TARGET_${target.toUpperCase().replace('-', '_')}_LINKER",
      "${android.ndkDirectory}/toolchains/llvm/prebuilt/${host}/bin/${clang}${windows ? '.cmd' : ''}"
    environment 'RUSTFLAGS', '-C link-arg=-Wl,-z,max-page-size=16384'
    commandLine 'cargo', 'build', '--release', '--target', target
  }
  def copy = tasks.register("cargoCopy_${abi}", Copy) {
    dependsOn cargo
    from "${crate}/target/${target}/release/libtectonic_generator.so"
    into "$projectDir/src/main/jniLibs/${abi}"
  }
  tasks.named('preBuild') { dependsOn copy }
}
```

- [ ] The Kotlin module. The generator gets its own queue, because Expo runs each default `AsyncFunction` on one shared queue.

```kotlin
package expo.modules.tectonicgenerator

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

class TectonicGeneratorModule : Module() {
  private external fun nativePing(n: Int): Int
  private val queue = CoroutineScope(Dispatchers.Default + SupervisorJob())

  override fun definition() = ModuleDefinition {
    Name("TectonicGenerator")
    AsyncFunction("ping") { n: Int -> nativePing(n) }.runOnQueue(queue)
  }

  companion object {
    init { System.loadLibrary("tectonic_generator") }
  }
}
```

- [ ] Write the iOS module. `ios/build-rust.sh` builds an XCFramework before `pod install`. CocoaPods then links it.

```bash
#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.cargo/bin:$PATH"
here="$(cd "$(dirname "$0")" && pwd)"
crate="$here/../../../../shared/tectonic-generator"
for target in aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios; do
  cargo rustc --release --manifest-path "$crate/Cargo.toml" --target "$target" --crate-type staticlib
done
sim="$crate/target/sim-universal"
mkdir -p "$sim"
lipo -create "$crate"/target/{aarch64-apple-ios-sim,x86_64-apple-ios}/release/libtectonic_generator.a -output "$sim/libtectonic_generator.a"
rm -rf "$here/TectonicGeneratorCore.xcframework"
xcodebuild -create-xcframework \
  -library "$crate/target/aarch64-apple-ios/release/libtectonic_generator.a" \
  -library "$sim/libtectonic_generator.a" \
  -output "$here/TectonicGeneratorCore.xcframework"
```

`ios/TectonicGenerator.podspec` (compare the other keys with `modules/camera-zoom-info/ios/CameraZoomInfo.podspec`):

```ruby
Pod::Spec.new do |s|
  s.name           = 'TectonicGenerator'
  s.version        = '1.0.0'
  s.summary        = 'Generates Tectonic puzzles'
  s.author         = ''
  s.homepage       = 'https://github.com/vandemaelefelix/sudoku'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.{h,swift}'
  s.public_header_files = 'tectonic_generator.h'
  s.vendored_frameworks = 'TectonicGeneratorCore.xcframework'
end
```

`tectonic_generator.h` declares `uint32_t tectonic_ping(uint32_t n);` and includes `<stdint.h>`. The Swift module:

```swift
import ExpoModulesCore

public class TectonicGeneratorModule: Module {
  private let queue = DispatchQueue(label: "expo.modules.tectonicgenerator", qos: .userInitiated)

  public func definition() -> ModuleDefinition {
    Name("TectonicGenerator")
    AsyncFunction("ping") { (n: UInt32) -> UInt32 in tectonic_ping(n) }.runOnQueue(queue)
  }
}
```

- [ ] `native.ts` holds the only native call, so that Jest can replace it and the checks in `index.ts` still run:

```ts
import { requireNativeModule } from 'expo'

export const native = requireNativeModule<{ ping(n: number): Promise<number> }>('TectonicGenerator')
```

- [ ] `just build-generator` runs `build-wasm.mjs`. `just build-generator-ios` runs `build-rust.sh`. `setup` calls the first one.
  The iOS recipes (`ios-simulator`, `ios-dev`, `ios-release`, `ios-measure`) call the second one before prebuild.
- [ ] A recipe installs nothing. It fails with the `rustup target add` command when a target is missing.
- [ ] Add `jniLibs/`, `*.xcframework`, `shared/tectonic-generator/{target,dist}/` to `.gitignore`.
- [ ] CI: install Rust with `dtolnay/rust-toolchain` (pinned SHA) in the composite actions `ts-checks` and `ios-simulator-build`.
  The two deploy workflows use `ts-checks`, so they get it too. `ts-checks` runs `just build-generator` before `just test-ts`.
  Add `shared/tectonic-generator/**` to the paths of `ios-simulator.yml`.
- [ ] Verify: Android build calls `ping` on the phone. `gh workflow run ios-simulator.yml --ref <branch>` passes. Ask before the push.
- [ ] **Gate.** Report build time added and any problem. Stop for the developer's go-ahead.
- [ ] Commit: `chore(core): add a Rust crate and a local module for the Tectonic generator (#<issue>)`.

### Task 2: Grid, random numbers and region builder

**Files:** Create `shared/tectonic-generator/src/{rng.rs,grid.rs,layout.rs}`, `tests/layout.rs`.

**Produces:** `Rng::new(seed)`, `Rng::below(n) -> u32` (integer only: Mulberry32 as in `common/random.ts`), `Grid { rows, cols, touching, orthogonal }`,
`build(grid, max, rng) -> Option<Filled { region_of, solution }>`.

- [ ] Write the failing test:

```rust
use tectonic_generator::{build_layout, check_layout};

#[test]
fn every_layout_is_valid_and_keeps_the_region_rules() {
    for (rows, cols) in [(2, 2), (5, 4), (8, 8), (11, 9), (2, 25), (16, 16), (25, 25)] {
        for max in if rows * cols <= 64 { 4..=9 } else { 5..=9 } {
            let (mut cells, mut regions) = (0, 0);
            for seed in 0..20 {
                let filled = build_layout(rows, cols, max, seed).expect("a layout");
                let sizes = check_layout(rows, cols, &filled).expect("connected regions, digits 1..size, no touching equals");
                assert!(sizes.iter().all(|&s| s <= max as usize));
                assert!(sizes.iter().any(|&s| s == (max.min(rows * cols)) as usize), "{rows}x{cols}/{max} seed {seed}");
                cells += sizes.iter().sum::<usize>();
                regions += sizes.len();
            }
            if rows * cols >= 3 * max {
                assert!(cells * 100 >= regions * max as usize * 70, "{rows}x{cols}/{max}");
            }
        }
    }
}
```

- [ ] Run `cargo test --release` in the crate. Expect: compile error.
- [ ] Implement. Start from `randomFilledLayout` (`generator.ts`). Use the two changes of `report.md`, step 2: at region
  size 5, take the best of 3 regions and return to the best state after 30 steps without progress; at size 4, place the
  digits first. Reject a finished layout without a region of the maximum size. `build` counts work units.
- [ ] Run the test. Expect: PASS. Note the time of `25 x 25 / 5`.
- [ ] Commit: `feat(core): build Tectonic layouts in Rust`.

### Task 3: Solver, carver and grade

**Files:** Create `src/{carver.rs,grade.rs}`, `tests/carve.rs`.

**Produces:** `Carver::new(&layout, &solution, limit)`, `remove(cell) -> Removal { removed: bool, needed: Level }`, `restore(cell)`, `givens()`, `work() -> u64`;
`grade(layout, givens) -> Grade { level, solved, hard_steps: u32 }`.

- [ ] Copy `docs/research/.../port/carver.rs.txt` to `carver.rs`. Its removal matches the TypeScript on 45 grids. Remove its file reading and timing.
- [ ] Port what it lacks from `carver.ts`: `restore`, `givens` and the needed level. Port the cases of `carver.test.ts` to `tests/carve.rs`.
- [ ] Count `work`: one unit for each `derive`, each trial and each grade step.
- [ ] Write the failing Rust test: on 200 layouts, each removal that `remove` accepts leaves a board that `grade` solves
  at or under the limit, and each refused removal does not.
- [ ] Implement `grade` as a plain solve with the same six techniques in the order of `techniques.ts`. Run `cargo test --release`. Expect: PASS.
- [ ] Commit: `feat(core): carve and grade Tectonic puzzles in Rust`.

### Task 4: `generate`

**Files:** Create `src/{generate.rs,ranges.rs}`, `tests/generate.rs`; modify `src/{lib.rs,ffi.rs}`, the two native modules, `index.ts`.
Create `mobile/modules/tectonic-generator/{agreement.test.ts,hashes.json}`, `shared/core/src/tectonic/generated.ts`.

**Consumes:** Tasks 2 and 3. **Produces:** the `Request`/`Puzzle` interface and the JSON above.

- [ ] Write the failing tests: (a) the same request twice gives equal JSON; (b) a puzzle has one solution; (c) with
  `generate_with_limit(request, 1, 200)` a 16x16 request returns the first complete puzzle and stops; (d) 8x7 Medium has at least 10 level hits and 8 range hits of 12;
  (e) 2x2 Medium returns an Easy puzzle and reports Easy; (f) rows 1, rows 26 and size 4 on 9x9 give `None`.
- [ ] Implement the rules of `generateAtLevel` (`generator.ts`): patches with `PATCH_LIMIT`, candidates, range, miss rule
  and reveal. Then replace "compare candidates" with "adjust one puzzle" (`report.md`, step 3).
- [ ] Copy the ranges of `stepRanges.ts` to `ranges.rs`. Add `src/bin/measure_ranges.rs`. It runs with the adjustment off,
  because the adjustment aims at the ranges. It makes 200 puzzles per level and maximum region size on 11x9 and 16x16.
  It prints the 25th and 75th percentile. Show the old and new ranges to the developer, then replace the values.
- [ ] `ffi.rs`: `tectonic_generate(seed, rows, cols, level, max) -> *mut c_char` and `tectonic_free(ptr)`; the JNI entry returns a `jstring`.
  A null pointer means `None`, and the TypeScript throws a `RangeError`.
- [ ] `index.ts`: `requireNativeModule('TectonicGenerator')`, parse the JSON, build `layout` with `makeTectonicLayout`.
- [ ] The two native modules call `generate` on their own queue. The WebAssembly loader reads the C string from `memory` and frees it.
- [ ] Write `agreement.test.ts`: 500 puzzles from WebAssembly. For each one, `gradeTectonic` gives the reported level,
  `solveTectonic` finds exactly the solution, and `solveTectonicByTechnique(tectonicStateFromBoard(..)).hardSteps`
  equals `hardSteps`. This test is the guard against two rule sets that drift apart.
- [ ] Write `hashes.json`: 20 fixed requests (all levels, small and 25x25) with the SHA-256 of their JSON. Assert it in
  `tests/generate.rs` and in `agreement.test.ts`. Task 6 asserts it on the phone and the iOS Simulator.
- [ ] Run `cargo test --release` and `agreement.test.ts`. Expect: PASS.
- [ ] Commit: `feat(core): generate Tectonic puzzles in Rust`.

### Task 5: Switch the app and delete the TypeScript generator

**Files:**
- Modify: `mobile/src/tectonic/utils/{puzzleStart,assistPreview}.utils.ts`, `sample.testkit.ts`, `mobile/src/utils/tectonicBench.utils.ts`, `mobile/jest.setup.ts`
- Modify tests that call the generator synchronously: `HomeScreen.test.tsx`, `play.utils.test.ts`, `play.utils.expert.test.ts`,
  `puzzleStart.utils.test.ts`, `mobile/test/routes.test.tsx`
- Modify: `shared/core/src/index.ts`, `shared/core/src/tectonic/{savedGame.ts,sizes.ts}`, the core tests that import `./generator`, `justfile` (remove `bench-generate-tectonic`)
- Delete: `shared/core/src/tectonic/{generator,carver,carverBoard,carverRules,carverTrial,stepRanges}.ts` with their tests, `shared/core/bench/{generateTectonic,measureStepRanges}.bench.ts`
- Keep: `grade.ts`. The app grades scans with it.

- [ ] Move `MIN_MAX_REGION_SIZE` to `sizes.ts`. It is all that `savedGame.ts` needs.
- [ ] Core tests that need a puzzle (`colouring`, `verify`): use fixed layouts in `tectonic/small.fixture.ts`. Core loads no WebAssembly.
- [ ] Jest: in `jest.setup.ts`, mock `./modules/tectonic-generator/native` with the WebAssembly loader. `sample.testkit.ts` calls the synchronous loader.
- [ ] Write the failing tests in `puzzleStart.utils.test.ts`: `opened` does not run before generation resolves, and it does
  not run when generation rejects. `onFailed` gets the error. A second start during generation returns null.
- [ ] Generate in `beforeStart`, not in `start`. `createStartRunner` calls `opened` right after `start`, so an async
  `start` would open an empty game screen. The shared runner does not change.

```ts
  const startGenerated = (make: () => Promise<Omit<TectonicProgress, 'id'>>, options: StartOptions) => {
    let made: Omit<TectonicProgress, 'id'>
    return run(() => puzzles.start({ gameType: 'tectonic', ...made, owner }), {
      ...options,
      beforeStart: async () => {
        await options.beforeStart?.()
        made = await make()
      },
    })
  }
```

`StartOptions` is the present type of the second argument of `startWith`. `generated` becomes async.
`newGame` and `newPuzzle` use `startGenerated`. `playScan` and `retry` keep `startWith`.
- [ ] `newPuzzle` shows no overlay today. Give it the `beforeGenerate` and `onFailed` options of `newGame`.
  Use the overlay of #474 in `tectonic/screens/PlayScreen/PlayScreen.tsx`. Add the test there.
- [ ] `assistPreview`: replace the generated preview with a fixed puzzle constant, so that it stays synchronous.
- [ ] Run `just typecheck` and `just test-changed`. Expect: only the known local failures (`web`, `backend/infra`). Compare with `develop` if unsure.
- [ ] Update TF-35 to TF-40 in `00-concepts/tectonic.md`, ADR-036 (amendment) and the glossary ("Carver" goes away or names Rust).
- [ ] Commit: `feat(app): generate Tectonic puzzles with the Rust module`.

### Task 6: Prove the targets

**Files:** Create `shared/tectonic-generator/src/bin/sweep.rs`; modify `mobile/src/utils/tectonicBench.utils.ts`, `sizes.ts`, `10-quality-requirements.md`.

- [ ] `sweep.rs` runs every setting with 12 seeds and writes one CSV line: setting, level hits, range hits, largest `work`.
  A setting that misses
  with 12 seeds gets 100 seeds (83 level hits, 67 range hits). A level with no hit gets 100 seeds with
  `generate_with_limit(request, u64::MAX, MAX_ATTEMPTS)`, to tell "does not exist" from "too rare".
- [ ] Time a list of about 30 settings on the phone: the presets; 25x25 with sizes 5 and 9; 8x8 size 4; 2x25; 5x4 Hard; and
  the settings with the most `work` in the sweep. Ask before you install on the phone.
- [ ] Assert `hashes.json` on the phone (bench screen) and in the iOS Simulator (a Maestro flow in CI).
- [ ] Fit milliseconds per work unit from the phone times. Set `WORK_LIMIT` so that the limit is under 2 s.
- [ ] Run the sweep again. Report each setting that misses a target. Follow the order in the spec.
- [ ] Turn on a preset level in `sizes.ts` only when the phone list shows that it passes. Add its test line in `sizes.test.ts`.
- [ ] Record the numbers in `10-quality-requirements.md`. Set ADR-038 to `Accepted` when the developer agrees.
- [ ] Add a CI step with a fixed sample of 20 settings (`cargo test --release`), with no time limits.
- [ ] Commit: `docs: record the Rust generator measurements`.

## Before the pull request

- [ ] A second agent reviews the branch without this context.
- [ ] The developer plays Hard and Expert on each preset, and tests iOS on a Mac.
- [ ] One pull request, `Closes #<issue>`, `Part of #300`. Then close #475 and #464, and ask about #463.
