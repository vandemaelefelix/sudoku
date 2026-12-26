# AGENTS.md: the Expo app

These instructions add to the root `AGENTS.md`. They apply to work in `mobile/`.

## Do not trust remembered Expo APIs

Expo changes its APIs in every SDK release. Before you write code that uses an Expo, EAS or
React Native API:

1. Read the major version of `expo` in `package.json`.
2. Read the docs for that version: `https://docs.expo.dev/versions/v<major>.0.0/`.
3. For other topics, start at `https://docs.expo.dev/llms.txt`. Do not answer from memory.

## Commands

| Task | Command |
| --- | --- |
| Add a dependency | For a package in Expo's bundled list, run `pnpm exec expo install <package>`. It picks the version that fits the SDK. For any other native package, run `pnpm add <package>@<version> --save-exact`. Pin the version, because a native module can break with an SDK upgrade |
| Start the dev server | `just app` |
| Build the development variant on a device | `just ios-dev <UDID>`. The app is "Sudoku Dev" with a DEV ribbon (ADR-022) |
| Build the production variant on a device | `just ios-release <UDID>`. The app is "Sudoku", a Release build (ADR-022) |
| Build the production variant on an Android device | `just android-release <device>`. The device is the `model:` value of `adb devices -l`. Android is possible but not tested in v1 (TC-1). See "Android build" below |
| Build the development variant in Release on a device, to measure the quality scenarios | `just ios-measure <UDID>`. It logs `[measure]` lines. See `docs/operations/measure-quality.md` |
| Build for the iOS Simulator | `just ios-simulator`. A Release build of the development variant, without code signing and without Metro (ADR-010). CI runs the same build |
| Check the native build in CI | `gh workflow run ios-simulator.yml --ref <branch>`. Start it before a pull request with a native change merges. A push to an open pull request starts no build (ADR-010) |
| Run the end-to-end flows | `just ios-simulator`, then `just e2e`. One flow: `just e2e mobile/e2e/resume.yaml`. On Android: `just android-release <device> development`, then `just android-e2e`. In CI: add the label `run: e2e` to the pull request, or run `gh workflow run e2e.yml --ref <branch>`. See "End-to-end flows" below |
| Render the app icons | `just icons`. Change the design in `tools/icons/geometry.mjs`, not in the PNGs |
| Check the Expo setup | `pnpm dlx expo-doctor` |
| Lint, typecheck, test | `just lint`, `just typecheck`, `just test-changed` from the repository root |

Run `just lint`, `just typecheck` and `just test-changed` before you say a task is done (see the root `AGENTS.md`).

## Rules

- `ios/` and `android/` are generated (Continuous Native Generation, ADR-002). Do not create,
  edit or commit them. Configure native behaviour in `app.json` and config plugins.
- Native modules need a development build, not Expo Go. Build locally with
  `pnpm exec expo run:ios`. Cloud builds (EAS) are not used yet (ADR-010).
- A native build needs Rust for the Tectonic generator (ADR-038), with the targets of its platform. The root
  `README.md` lists the targets.
- On iOS, run `just build-generator-ios` before `pnpm exec expo run:ios`. Run it again after every change of the crate
  `shared/tectonic-generator`. Without this step, the app links the old library. The recipes `just ios-dev`,
  `just ios-release`, `just ios-measure` and `just ios-simulator` run it first. `just ios-simulator-build` does not.
- Keep the folders: `src/app/` (routes), `src/home/` (home UI), `src/sudoku/` (Sudoku UI), `src/tectonic/` (Tectonic UI, in the same folders; it never imports `src/sudoku/`),
  `src/settings/` (the Settings UI: screens, components, hooks, utils, constants),
  `src/preferences/` (the saved settings: `SettingsRepository`, the setting store, `useSettingValue` and `useHaptics`), `src/stats/` (stats UI: screens, components, hooks, utils, constants), `src/techniques/` (the techniques screen and the technique pages: screens, components, utils, constants), `src/scan/` (scan UI), `src/i18n/` (the translations, ADR-033: the provider, the language setting, the polyfills and the catalogues in `messages/`), `src/components/` (UI that more than one feature uses, for example `Icon`, `Screen`, `FramedCard` and `PanelButton`), `src/gameKit/` (UI, hooks, utils and constants shared by `sudoku/` and `tectonic/`), `src/hooks/` (hooks that more than one feature uses, for example `useEased`), `src/scanner/` (scanner, entered only through
  `src/scanner/index.ts`), `src/storage/` (game storage), `src/splash/` (the animated splash) and `src/account/` (the
  Clerk account: the provider, the sign-in screens and the Settings section) and `src/sync/` (the history sync:
  the service, the API client and the provider) and `src/scanShare/` (the scan upload, ADR-030: the record, the crop, the queue, the uploader
  and the sharing switch; it does not import `src/scan/`, and the scan UI hands it a `FinalGrid` from `src/utils/finalGrid.utils.ts`). The uploader sends the photo length in `x-jpeg-bytes` and sets the same `Content-Length` on the `PUT`: the presigned URL signs it. `expo-network` and `expo-image-picker` are native modules, so a change to
  them needs a new development build. `expo-image-picker` asks for no photo library permission: `app.json` sets
  `photosPermission` and `microphonePermission` to `false`.
- Every text that the player sees or hears comes from a catalogue (ADR-033). Add the id to `src/i18n/messages/en.ts`
  and the Dutch message to `nl.ts` in the same change. Use a word of `nl.words.md` for each term. Read the formatter with
  `useIntl` from `@/i18n/hooks/useIntl`. A util gets it as a `Formatter` parameter. `just lint` refuses literal text
  (`sudoku/no-literal-text`). `expo-localization` is a native module, so a change to it needs a new development build.
- Do not call a method of ES2023 or later: `toSorted`, `toReversed`, `toSpliced`, `with`, `findLast`, `findLastIndex`,
  `Object.groupBy` or `Promise.withResolvers`. The app runs on Hermes, which lacks them.
  - `mobile/tsconfig.json` sets `lib` to ES2022, so `just typecheck` refuses them. The rule holds in tests too: Jest runs
    on Node, which has them, so a test hides the crash.
  - Sort or reverse a copy: `[...items].sort(...)`. `.oxlintrc.json` turns off `unicorn/no-array-sort` and
    `unicorn/no-array-reverse` for `mobile/`, because both ask for `toSorted` and `toReversed`. So no lint rule checks
    the copy. Make sure the array is not shared before `sort` or `reverse` changes it.
- Navigation follows ADR-016: Expo Router 57. A route file in `src/app/` only renders one screen
  from a feature folder. `_layout.tsx` holds the `Stack` and app-wide providers. Do not put logic,
  state, styles or tests in `src/app/`. A route param is a URL string. Load data from a
  repository, not from a param.

## Android build

Android is possible but not tested in v1 (TC-1). `just android-release <device> [variant]` takes the variant `development` or `production` (default `production`) and refuses another value. The recipe needs these tools:

1. JDK 17. React Native 0.86 compiles with the Java 17 toolchain. Set `JAVA_HOME` to it.
2. The Android SDK with platform-tools. Set `ANDROID_HOME` to it. Gradle downloads the platform and the NDK.
3. On Windows, an SDK CMake of 3.31 or later, and long paths turned on. The ninja of CMake 3.22 fails on the long pnpm
   paths with "build.ninja still dirty". `just android-release` uses the newest SDK CMake.
4. Rust with the Android targets. Gradle runs `cargo` for the generator in each build.

Android needs these settings in `app.json`:

- `minSdkVersion` 26 through `expo-build-properties`. The resizer of VisionCamera needs API 26.
- A transparent splash image for Android. Without an image, `expo-splash-screen` points the theme at a logo that it
  does not make, and the build fails.

`src/scanner/model.ts` copies the model to a file on Android first. A release build bundles it as a raw resource, and
the Android loader of fast-tflite 3.0.1 reads only a URL.

## End-to-end flows

The Maestro flows in `e2e/` drive the Release app on the iOS Simulator (ADR-010, layer 5). They need no Metro.

1. Install Maestro once:
   - `brew tap mobile-dev-inc/tap`
   - `brew trust --formula mobile-dev-inc/tap/maestro`
   - `brew install mobile-dev-inc/tap/maestro`
2. Install the model with `just install-model <run>`. The scan flow needs it.
3. Build the app: `just ios-simulator`. After a change in `src/`, `just ios-simulator-build` is enough.
4. Run the flows: `just e2e`. Without the model, run `just e2e mobile/e2e --exclude-tags model`.

- `just e2e` uses its own simulator, "Sudoku E2E iOS 26". It creates the simulator the first time.
- Homebrew installs the Java of Maestro keg-only. `just e2e` sets `JAVA_HOME` to it.
- When `xcode-select -p` points to the Command Line Tools, set `DEVELOPER_DIR` to the Xcode app first.

Rules for a flow:

- Find an element by its `testID`, not by visible text. Add a `testID` when a flow needs one.
- Do not rename or remove a `testID` that a flow uses. Search `e2e/` first.
- Start each flow with `launchApp` and `clearState: true`, so it does not depend on another flow.
- Put a shared step in `e2e/common/`. `maestro test` runs only the files at the top of `e2e/`.
- Give a flow that needs the real model the tag `model`. CI has only the stub model (SUD-08).

## Layout inside a feature

A feature folder (`src/home/`, `src/sudoku/`, `src/tectonic/`, `src/settings/`, `src/stats/`, `src/techniques/`, `src/scan/`, `src/storage/`, `src/splash/`, `src/account/`, `src/sync/`, `src/scanShare/`) has these folders. Create a folder only when it
has a file.

| Folder | Holds |
| --- | --- |
| `screens/<Name>/` | A screen. It composes components and hooks |
| `components/<Name>/` | A component |
| `hooks/<name>/` | A hook |
| `utils/` | One `<domain>.utils.ts` file per domain, with its `<domain>.utils.test.ts` |
| `constants/` | One `<domain>.constants.ts` file per domain, for the values of the utils of that domain |

A screen, component or hook folder holds these files. Only `<Name>.tsx` and `index.ts` are always
there.

| File | Holds |
| --- | --- |
| `<Name>.tsx` | The component, screen or hook (`<name>.ts` for a hook) |
| `<Name>.styles.ts` | The `StyleSheet` from `react-native-unistyles`. Themed styles live here: `StyleSheet.create(theme => …)` (ADR-015) |
| `<Name>.constants.ts` | The constants that only this module uses |
| `<Name>.test.tsx` | The tests |
| `index.ts` | Named re-exports of the folder's public items. Nothing else |

A service module has no UI: a repository, a store, a queue or an API client. It may sit at the feature
root. In a feature folder, every hook goes in `hooks/<name>/`, also when only one module uses it. The exceptions are
`src/scanner/` and `src/theme/`: a hook there sits beside the code that it serves. Pure code goes in `utils/`.

Test code that is not a test sits in a test kit: a file named `<name>.testkit.ts`. A test kit holds fixtures and
fakes that more than one test file uses. Jest does not collect it as a test. No production file imports it.
`just lint` checks the last rule (`no-production-import-of-a-testkit`).

Code that more than one feature uses lives in `src/utils/` and `src/constants/`. The scanner keeps
its own files behind `src/scanner/index.ts` (SUD-05). The Tectonic scanner is in `src/scanner/tectonic/`. The scanner does
not import `@sudoku/core`: it returns plain data and the scan UI turns that into a game. `src/scan/effects/` holds the one
live overlay: the dot field in `gathering-dots/`, its scene and its engine (ADR-014).

### Import rules

`just lint` checks every rule in this list.

1. Import with the `@/` alias (`src/`), `@assets/` (`assets/`) or `@modules/` (`modules/`, the local Expo modules). Use `./` only for a file in the
   same folder. Do not use `../`.
2. Import a folder through its `index.ts`, for example `@/scan/components/TransitionCanvas`. Inside
   the folder, import the sibling file directly.
3. Do not write a barrel that collects other folders, and do not use `export *`. The one module
   entry is `src/scanner/index.ts`.
4. Do not create a circular import. Two checks catch it: oxlint `import/no-cycle` and
   dependency-cruiser `no-circular`.
5. A utils or constants file does not import React, React Native, components, screens or hooks.
   A constants file imports only other constants files and types.
6. A styles file imports only `react-native`, `react-native-unistyles` and `src/theme/`.
7. A component or hook does not import a screen.
8. A test mocks the path that the code imports, which is the folder path.
9. A feature folder (`home`, `sudoku`, `tectonic`, `settings`, `stats`, `techniques`, `scan`) does not import a sibling feature.
   The allowlist in `.dependency-cruiser.cjs` names the imports that remain. Move shared code to `src/components/`,
   `src/hooks/`, `src/preferences/`, `src/utils/` or `src/constants/`.
   `src/sudoku/` and `src/tectonic/` never import each other, and the allowlist does not cover this pair.
10. Nothing in `src/components/`, `src/hooks/` or `src/preferences/` imports a feature folder. `src/gameKit/` imports no feature folder except `src/storage/` for shared progress and save hooks.

### Theme

The theme follows ADR-015. `src/theme/` holds every colour value.

1. Do not write a colour value outside `src/theme/`. `just lint` refuses hex values, `rgb()`, `hsl()` and
   the names `white`, `black` and `transparent`. It cannot see other colour names, such as `red`.
2. Read a token from the theme in a styles file. In a Skia surface, read it with `useUnistyles()`. Make the
   paints again when the theme changes. To give a theme value to a native prop that is not a style,
   such as the track colour of a `Switch`, wrap the component with `withUnistyles` from
   `react-native-unistyles`.
3. Do not spread a Unistyles style. It loses the theme binding. Pass an array: `[styles.cell, { left }]`.
4. Use a semantic token in most components. Use a component token only in its own component.
5. Do not import the `palette.ts` file of a theme. Only the folder of that theme reads it. `just lint`
   checks this rule.
6. To add a colourway of the Op-art style (ADR-021, ADR-025, ADR-026):
   - Add its name to `ThemeName` in `src/theme/theme.types.ts`.
   - Add a folder in `src/theme/themes/` with `palette.ts`, `<name>.ts` and `index.ts`. The palette is an
     `OpartPalette`, with `colourEntry` for the Colour look. `<name>.ts` calls `buildOpartTheme` from
     `src/theme/opart/` twice: once for Light and once for Colour. It exports both themes.
   - Add one line to `THEMES` and one line to `COLOUR_THEMES` in `src/theme/themes/registry.ts`, and the two names to
     `APP_THEMES` in `src/theme/unistyles.ts`. The picker, the saved preference, the Unistyles registration and the
     contrast test read these lists.
   - Do not write the Colour values by hand. `src/theme/opart/opart.colour.ts` derives them from the accent.
   - The first frame of the splash overlay is white and equals the native splash. After it, the overlay uses the colours of the saved look.
   - Add one line to `DECORATIONS` in `src/theme/decorations/registry.ts`.
   - Put a new font, only when a colourway needs one, in `assets/fonts/` with its PostScript name as the file name, with its licence.
     List it in the `expo-font` plugin in `app.json`. A font needs a new development build.

### Worklets

Put a helper or a constant above the worklet that uses it. A worklet captures its outside values
when it is defined, so a helper declared further down the file is `undefined` inside the worklet.
An imported value is always safe.
