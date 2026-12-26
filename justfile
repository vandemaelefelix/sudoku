set shell := ["bash", "-euo", "pipefail", "-c"]
# A git-ignored .env can hold SUDOKU_IMAGES: one image store for all worktrees (ADR-018)
set dotenv-load := true

# Show every recipe
default:
    @just --list

# The generated SST types feed boundaries and typecheck:infra
# Install all dependencies. Run it once in a new clone or worktree
[group('setup')]
setup:
    #!/usr/bin/env bash
    set -euo pipefail
    pnpm install
    # The account guard of sst.config.ts refuses other AWS variables. The install needs no credentials.
    env -u AWS_PROFILE -u AWS_ACCESS_KEY_ID pnpm exec sst install --stage felix
    # Training packages have no Windows build (see test-ml). Windows gets the dev tools only.
    case "$OSTYPE" in msys*|cygwin*) uv sync --directory ml --only-group dev ;; *) uv sync --directory ml ;; esac
    just build-generator

# Build the Tectonic generator (Rust) as WebAssembly, for the tests on a computer
[group('setup')]
build-generator:
    rustup target list --installed | grep -x wasm32-unknown-unknown >/dev/null || { echo "A Rust target is missing. Run: rustup target add wasm32-unknown-unknown" >&2; exit 1; }
    node shared/tectonic-generator/build-wasm.mjs

# Build the Tectonic generator as the XCFramework of the iOS app. It needs macOS with Xcode
[group('setup')]
build-generator-ios:
    bash mobile/modules/tectonic-generator/ios/build-rust.sh

# The tests of the Tectonic generator crate, with the fixed sample of settings (ADR-038)
[group('test')]
test-generator:
    cargo test --release --manifest-path shared/tectonic-generator/Cargo.toml

# Start the Expo dev server
[group('mobile')]
app:
    pnpm --filter mobile start

# Run every test
[group('test')]
test: test-ts test-api test-ml

# Run only the tests that the changes since a base can break. CI runs every test
[group('test')]
test-changed base="origin/develop": build-generator
    node tools/affected/test-changed.mjs "{{base}}"

# Vitest (core, sync contract, the sync-api unit tests), Jest (app) and the tool tests
[group('test')]
test-ts: build-generator && test-tools
    pnpm -r test

# The node --test files of tools/ and backend/infra/
[group('test')]
test-tools:
    node --test 'tools/affected/*.test.mjs'
    node --test 'tools/oxlint/*.test.mjs'
    node --test 'tools/icons/*.test.mjs'
    node --test 'tools/layout/*.test.mjs'
    node --test 'tools/boundaries/*.test.mjs'
    node --test 'tools/levels/*.test.mjs'
    node --test 'tools/delete-scans/*.test.mjs'
    node --test 'backend/infra/*.test.ts'

# Run the tests that have a time limit, one file at a time. Close heavy programs first
[group('test')]
test-speed:
    SPEED_TESTS=1 pnpm --filter @sudoku/core exec vitest run --no-file-parallelism nextStepsTime solveTime src/sudoku/generator.test src/sudoku/grading/grade.test src/sudoku/solver.test
    SPEED_TESTS=1 pnpm --filter mobile exec jest suggestFix.utils

# The limit of nextSteps is 5 ms for one call
# Time nextSteps and the generation of each level (QR-12)
[group('test')]
bench-core:
    pnpm --filter @sudoku/core bench

# Measure how many generated puzzles the solver techniques solve. It takes minutes
[group('test')]
technique-coverage:
    pnpm --filter @sudoku/core technique-coverage

# Time the puzzle generation of each level, as a table for the quality record (QR-12)
[group('test')]
bench-generate:
    pnpm --filter @sudoku/core exec vitest bench --run --silent=false bench/generate.bench.ts

# The DynamoDB Local image of the sync-api tests (ADR-027). Pin an exact tag
dynamodb_image := "amazon/dynamodb-local:3.3.1"
dynamodb_port := env("DYNAMODB_PORT", "8000")

# Start DynamoDB Local for the sync-api tests. All worktrees share one container
[group('test')]
dynamodb-up:
    docker info >/dev/null 2>&1 || { echo "Docker does not run. Start Docker Desktop or Colima." >&2; exit 1; }
    docker start sudoku-dynamodb >/dev/null 2>&1 || docker run -d --name sudoku-dynamodb -p {{dynamodb_port}}:8000 {{dynamodb_image}} -jar DynamoDBLocal.jar -inMemory -sharedDb >/dev/null
    for _ in $(seq 30); do curl -s -o /dev/null http://localhost:{{dynamodb_port}} && exit 0; sleep 0.5; done; echo "DynamoDB Local did not start on port {{dynamodb_port}}." >&2; exit 1

# Stop and remove DynamoDB Local
[group('test')]
dynamodb-down:
    docker rm -f sudoku-dynamodb

# Vitest for sync-api against DynamoDB Local
[group('test')]
test-api: dynamodb-up
    DYNAMODB_ENDPOINT=http://localhost:{{dynamodb_port}} pnpm --filter @sudoku/sync-api test:db

# pytest (ml). Skipped on Windows: litert-converter has no Windows build
[group('test')]
test-ml:
    #!/usr/bin/env bash
    set -euo pipefail
    case "$OSTYPE" in msys*|cygwin*) echo "SKIPPED: the ml tests did not run. They do not run on Windows. CI runs them (ci-ml)." >&2; exit 0 ;; esac
    uv run --directory ml pytest -q

# Every lint, including the boundary rules
[group('checks')]
lint: lint-ts boundaries lint-ml check-layout

# oxlint and the oxfmt check for all TypeScript
[group('checks')]
lint-ts: format-check
    pnpm lint

# Format TypeScript, JavaScript and JSON with oxfmt
[group('checks')]
format:
    pnpm format

# Fail when a file is not formatted
[group('checks')]
format-check:
    pnpm format:check

# SUD-03, SUD-04, SUD-05, the sync contract, the account boundary (ADR-028) and the backend boundaries (ADR-027)
# Check the import rules between the packages
[group('checks')]
boundaries:
    pnpm boundaries
    node tools/boundaries/check-rules-match.mjs

# SUD-12: the root holds only the folders and files of ADR-029
[group('checks')]
check-layout:
    node tools/layout/check-layout.mjs

# ruff for ml/
[group('checks')]
lint-ml:
    uv run --directory ml --only-group dev ruff check .
    uv run --directory ml --only-group dev ruff format --check .

# TypeScript typecheck for every package
[group('checks')]
typecheck:
    pnpm -r typecheck

# Bundle the iOS app with Metro, without Xcode
[group('mobile')]
bundle: _require-model
    pnpm --filter mobile exec expo export --platform ios --output-dir dist

# Render every app icon and favicon PNG into mobile/assets/icons (ADR-022)
[group('mobile')]
icons:
    node tools/icons/render.mjs

_require-model:
    test -f mobile/assets/models/cell-classifier.tflite || { echo "The model is missing. Run: just install-model <run>" >&2; exit 1; }

# Run a clean expo prebuild only when the variant or a native input changed since the last good one (ADR-022)
_prebuild platform variant:
    #!/usr/bin/env bash
    set -euo pipefail
    cd mobile
    # Contents, not time stamps: the generator builds recreate folders under modules/ on every run.
    inputs=$(find app.json app.config.ts package.json ../pnpm-lock.yaml ../pnpm-workspace.yaml locales assets modules \
      \( -name build -o -name .gradle -o -name node_modules -o -name jniLibs -o -name '*.xcframework' -o -name .DS_Store \) -prune \
      -o -type f -print | LC_ALL=C sort)
    fingerprint=$(printf '%s\n' "{{variant}}" "${SYNC_API_URL:-}" "${SCAN_APP_KEY:-}" "$inputs"; tr '\n' '\0' <<<"$inputs" | xargs -0 git hash-object --)
    stamp="{{platform}}/.sudoku-variant"
    if [ -f "$stamp" ] && [ "$(cat "$stamp")" = "$fingerprint" ]; then exit 0; fi
    # Without EXPO_NO_GIT_STATUS a declined prompt exits 0, and the stamp would mark an old project as current.
    EXPO_NO_GIT_STATUS=1 APP_VARIANT={{variant}} pnpm exec expo prebuild --platform {{platform}} --clean
    # expo prebuild exits 0 when pod install fails. Without a stamp, the next run tries again.
    if [ "{{platform}}" != "ios" ] || [ -f ios/Podfile.lock ]; then printf '%s\n' "$fingerprint" > "$stamp"; fi

_ios-device variant device *flags: build-generator-ios
    just _prebuild ios "{{variant}}"
    cd mobile && APP_VARIANT={{variant}} pnpm exec expo run:ios --device "{{device}}" {{flags}}

# Find the UDID with: xcrun devicectl list devices
# Build the development variant and install it on an iPhone (ADR-022)
[group('mobile')]
ios-dev device: (_ios-device "development" device)

# Build the production variant in Release and install it on an iPhone (ADR-022)
[group('mobile')]
ios-release device: (_ios-device "production" device "--configuration" "Release")

# The device is the model: value of adb devices -l. The e2e flows need the development variant.
# Pass arch=all for every ABI. Without it, the build has only the ABI of the device
# Build a variant in Release and install it on an Android device (TC-1)
[group('mobile')]
android-release device variant="production" arch="auto": _require-model
    bash mobile/scripts/android-release.sh "{{device}}" "{{variant}}" "{{arch}}"

# Build the development variant in Release and install it on an iPhone, to measure quality
[group('mobile')]
ios-measure device: _require-model (_ios-device "development" device "--configuration" "Release")

# Build the development variant in Release for the iOS Simulator, without code signing (ADR-010)
[group('mobile')]
ios-simulator: _require-model build-generator-ios
    just _prebuild ios development
    just ios-simulator-build

# The app lands in mobile/DerivedData/Build/Products/Release-iphonesimulator/SudokuDev.app
# Run only xcodebuild, on the mobile/ios that just ios-simulator made
[group('mobile')]
ios-simulator-build:
    cd mobile/ios && xcodebuild -workspace SudokuDev.xcworkspace -scheme SudokuDev -configuration Release -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath ../DerivedData ARCHS=arm64 CODE_SIGNING_ALLOWED=NO -quiet build

# Pass one flow file, or flags such as --exclude-tags model
# Run the Maestro flows on the app of just ios-simulator
[group('mobile')]
e2e flow="mobile/e2e" *flags:
    bash mobile/scripts/e2e-ios.sh {{flow}} {{flags}}

# Install the app first: just android-release <device> development
# Run the Maestro flows on the Android device that adb finds
[group('mobile')]
android-e2e flow="mobile/e2e" *flags:
    bash mobile/scripts/e2e-android.sh {{flow}} {{flags}}

# Lint the GitHub Actions workflows and actions. Needs actionlint: brew install actionlint
[group('checks')]
lint-workflows:
    actionlint

# Check relative links in the docs
[group('checks')]
docs-check:
    python3 tools/check_links.py docs AGENTS.md README.md mobile shared backend web tools ml/README.md ml/LABELLING.md ml/DATA_SOURCES.md ml/dataset/README.md

# Regenerate the preprocessing reference fixtures (synthetic only, ADR-013)
[group('ml-train')]
preprocess-fixtures:
    uv run --directory ml python -m sudoku_ml.training.fixtures ../shared/fixtures/preprocess

# It uses only the cells that a person verified (ADR-030)
# Train a model from a config in ml/configs/
[group('ml-train')]
train config="cell-classifier":
    uv run --directory ml python -m sudoku_ml.training.train configs/{{config}}.toml

# Open the explainer notebooks in ml/notebooks/ in JupyterLab
[group('ml-train')]
notebooks:
    uv run --directory ml --group notebooks jupyter lab notebooks

# Export a training run to TFLite and check it against PyTorch and TFLite 2.17
[group('ml-train')]
export run:
    uv run --directory ml python -m sudoku_ml.training.export {{run}}

# The run path is relative to ml/
# Copy an exported run into the app, without the promote gate (ADR-007)
[group('ml-train')]
install-model run version="1.0.0":
    uv run --directory ml python -m sudoku_ml.training.install {{run}} ../mobile/assets/models {{version}}

# Option: --forget-missing drops the rows of vanished cells
# Rewrite ml/dataset/cells.csv from the cell folders and the journal
[group('ml-data')]
dataset-manifest *flags:
    uv run --directory ml python -m sudoku_ml.dataset.manifest {{flags}}

# Options: --source, --licence
# Copy a folder of sudoku photos into the image store and find the grid in each
[group('ml-data')]
import-photos folder *flags:
    folder="$(realpath "{{folder}}")" && uv run --directory ml python -m sudoku_ml.ingest.photo_import "$folder" {{flags}}

# Find the device with: xcrun devicectl list devices
# For the development variant, pass app=com.vandemaelefelix.sudoku.dev
# Copy the scans that the player corrected on the phone to a folder on the Mac
[group('ml-data')]
pull-device-scans device destination="$HOME/scan-corrections" app="com.vandemaelefelix.sudoku":
    mkdir -p "{{destination}}"
    xcrun devicectl device copy from --device "{{device}}" --domain-type appDataContainer --domain-identifier "{{app}}" --source Documents/scan-corrections --destination "{{destination}}"

# Pass the table and the bucket of the stage. The Fetch step of the labelling app finds them itself
# Download the uploaded scans of a stage (ADR-030). Run just aws-login first
[group('ml-data')]
pull-scans table bucket:
    {{sudoku_aws}} uv run --directory ml python -m sudoku_ml.ingest.pull_scans --table "{{table}}" --bucket "{{bucket}}"

# Run it once, for the scans of the first pull
# Set the accepted uploaded scans back to unchecked, for the Outlines step (ADR-030)
[group('ml-data')]
reset-scan-outlines:
    uv run --directory ml python -m sudoku_ml.ingest.scan_outlines

# Pass the table and the bucket of the stage
# Delete the scans of one contributor ID or user ID (ADR-030). Run just aws-login first
[group('backend')]
delete-scans table bucket owner:
    {{sudoku_aws}} node tools/delete-scans/cli.ts "{{table}}" "{{bucket}}" "{{owner}}"

# The header of the CSV is file,new_label
# Move cells to the digits in a relabel CSV, then rewrite ml/dataset/cells.csv
[group('ml-data')]
relabel file:
    file="$(realpath "{{file}}")" && uv run --directory ml python -m sudoku_ml.labelling.relabel "$file"
    just dataset-manifest

# The labelling app runs it too
# Rank the likely wrong labels into ml/dataset/work/suspects.csv
[group('ml-data')]
suspects:
    uv run --directory ml python -m sudoku_ml.training.suspects

# The labelling app does this by itself. The run path is relative to ml/
# Pre-label the open cells and the digit folders with a model
[group('ml-data')]
prelabel-cells run="":
    uv run --directory ml python -m sudoku_ml.training.prelabel {{run}}

# It builds the app when a source is newer than the build. At the start the server repairs a stopped session,
# rewrites ml/dataset/cells.csv and pre-labels the open cells
# Open the labelling app on 127.0.0.1 (ADR-034)
[group('ml-data')]
label-cells port="8765":
    #!/usr/bin/env bash
    set -euo pipefail
    built=tools/label-app/dist/index.html
    if [ ! -f "$built" ] || [ -n "$(find tools/label-app/src tools/label-app/index.html tools/label-app/package.json tools/label-app/vite.config.ts -newer "$built" -print -quit)" ]; then
      pnpm --filter @sudoku/label-app build
    fi
    uv run --directory ml python -m sudoku_ml.labelling.label_server --port "{{port}}"

# Check that the images and the two tables in ml/dataset/ agree
[group('ml-data')]
check-data:
    uv run --directory ml python -m sudoku_ml.dataset.data_check

# Reverse every change of one unfinished labelling session. A finished session needs git
[group('ml-data')]
label-rollback session:
    uv run --directory ml python -m sudoku_ml.labelling.label_server rollback {{session}}
    just dataset-manifest

# SST reads AWS_* variables before its own profile. These recipes remove them, so only the profile sudoku is used (ADR-027)
sudoku_aws := "env -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN AWS_PROFILE=sudoku"

# The profile sudoku reads this session. A bare aws login writes into the wrong profile
# Sign in to the personal AWS account
[group('backend')]
aws-login:
    aws login --profile sudoku-login

# Deploy the backend to a stage: felix, dev or production. Run just aws-login first
[group('backend')]
deploy-api stage:
    {{sudoku_aws}} node backend/infra/check-account.ts
    {{sudoku_aws}} node backend/infra/kill-switch-check.ts "{{stage}}"
    {{sudoku_aws}} pnpm exec sst deploy --stage "{{stage}}"

# It shows the cost of the month and asks first. Option: --yes
# Turn a stage on again after the kill switch stopped it (ADR-027)
[group('backend')]
api-on stage *flags:
    {{sudoku_aws}} node backend/infra/check-account.ts
    {{sudoku_aws}} node backend/infra/api-on.ts "{{stage}}" {{flags}}

# Show what a deploy would change on a stage, without a change
[group('backend')]
diff-api stage:
    {{sudoku_aws}} node backend/infra/check-account.ts
    {{sudoku_aws}} pnpm exec sst diff --stage "{{stage}}"

# Remove a stage of the backend. SST refuses production (protect)
[group('backend')]
remove-api stage:
    {{sudoku_aws}} node backend/infra/check-account.ts
    {{sudoku_aws}} pnpm exec sst remove --stage "{{stage}}"

# Export CLERK_SECRET_KEY of the development instance first
# Smoke-test the sync API on a deployed stage with a real Clerk token
[group('backend')]
smoke-api stage user:
    node backend/api/scripts/smoke.ts "{{stage}}" "{{user}}"

# Typecheck sst.config.ts and backend/infra/. It downloads the SST providers the first time
[group('checks')]
typecheck-infra:
    {{sudoku_aws}} pnpm exec sst install --stage felix
    pnpm typecheck:infra
