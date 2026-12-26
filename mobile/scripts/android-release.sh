#!/usr/bin/env bash
# Use: just android-release <device> [variant]. It runs from the repository root.
set -euo pipefail
device="$1"
variant="$2"
case "$variant" in development|production) ;; *) echo "The variant is development or production, not $variant" >&2; exit 1 ;; esac
sdk="${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK}"
cd mobile
APP_VARIANT="$variant" pnpm exec expo prebuild --platform android --clean
# The ninja of the default CMake 3.22 fails on the long pnpm paths on Windows. A newer SDK CMake, if installed, wins.
cmake=$({ ls -d "$sdk"/cmake/*/ 2>/dev/null || true; } | sort -V | tail -1)
if [ -n "$cmake" ]; then echo "cmake.dir=$(echo "${cmake%/}" | tr '\\' '/')" >> android/local.properties; fi
APP_VARIANT="$variant" pnpm exec expo run:android --device "$device" --variant release
