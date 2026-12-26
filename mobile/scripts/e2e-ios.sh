#!/usr/bin/env bash
# Use: just e2e [flow] [maestro flags]. It runs from the repository root.
set -euo pipefail
# The flows clear the app data, so they never run on a simulator of daily use.
simulator="Sudoku E2E iOS 26"
app=mobile/ios/DerivedData/Build/Products/Release-iphonesimulator/SudokuDev.app
test -d "$app" || { echo "The app is missing. Run: just ios-simulator" >&2; exit 1; }
udid=$(xcrun simctl list devices available | grep -F "$simulator (" | grep -oE '[0-9A-F-]{36}' | head -1 || true)
# The flows use iOS 26, like the CI runner: it has Xcode 26.6 and no iOS 27 runtime.
if [ -z "$udid" ]; then
  runtime=$(xcrun simctl list runtimes available | grep -E '^iOS 26\.' | tail -1 | awk '{print $NF}')
  test -n "$runtime" || { echo "No iOS 26 simulator runtime. Install one in Xcode: Settings > Components" >&2; exit 1; }
  udid=$(xcrun simctl create "$simulator" "iPhone 17" "$runtime")
fi
xcrun simctl bootstatus "$udid" -b >/dev/null
xcrun simctl install "$udid" "$app"
xcrun simctl addmedia "$udid" shared/fixtures/imports/screenshot-digital.png
# Homebrew installs the Java of Maestro keg-only, so java is not on the PATH.
if [ -z "${JAVA_HOME:-}" ] && command -v brew >/dev/null; then
  jdk="$(brew --prefix openjdk)/libexec/openjdk.jdk/Contents/Home"
  if [ -d "$jdk" ]; then export JAVA_HOME="$jdk"; fi
fi
MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true maestro --device "$udid" test "$@"
