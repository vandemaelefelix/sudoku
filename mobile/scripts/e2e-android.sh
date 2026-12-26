#!/usr/bin/env bash
# Use: just android-e2e [flow] [maestro flags]. It runs from the repository root.
set -euo pipefail
flow="$1"
shift
# Git Bash rewrites /sdcard paths into Windows paths unless this is set.
export MSYS_NO_PATHCONV=1
command -v adb >/dev/null || { echo "adb is not on the PATH. Install the Android SDK platform-tools" >&2; exit 1; }
command -v maestro >/dev/null || { echo "maestro is not on the PATH. See https://docs.maestro.dev" >&2; exit 1; }
serials=$(adb devices | tr -d '\r' | awk 'NR>1 && $2=="device" {print $1}')
test -n "$serials" || { echo "No Android device found. Connect one with USB debugging on, then check: adb devices -l" >&2; exit 1; }
if [ -z "${ANDROID_SERIAL:-}" ]; then
  test "$(echo "$serials" | wc -l)" -eq 1 || { echo "More than one Android device. Set ANDROID_SERIAL to one of: $(echo $serials)" >&2; exit 1; }
fi
serial=${ANDROID_SERIAL:-$serials}
# The flows clear the app data, so they only run against the development variant.
adb -s "$serial" shell pm list packages com.vandemaelefelix.sudoku.dev | tr -d '\r' | grep -qx "package:com.vandemaelefelix.sudoku.dev" || { echo "The app is missing on $serial. Run: just android-release <device> development" >&2; exit 1; }
adb -s "$serial" push shared/fixtures/imports/screenshot-digital.png /sdcard/Pictures/screenshot-digital.png >/dev/null
adb -s "$serial" shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/screenshot-digital.png >/dev/null
# Maestro needs Java. A JAVA_HOME of Android Studio is the fallback.
if [ -z "${JAVA_HOME:-}" ] && [ -d "${PROGRAMFILES:-}/Android/Android Studio/jbr" ]; then
  export JAVA_HOME="${PROGRAMFILES}/Android/Android Studio/jbr"
fi
# scan.yaml picks a photo in the iOS picker, so the default run leaves out the model flows. Pass a flow to run one.
if [ "$flow" = "mobile/e2e" ]; then set -- --exclude-tags model "$@"; fi
MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true maestro --device "$serial" test "$flow" "$@"
