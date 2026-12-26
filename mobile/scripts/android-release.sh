#!/usr/bin/env bash
# Use: just android-release <device> [variant] [arch]. It runs from the repository root.
set -euo pipefail
device="$1"
variant="$2"
case "$variant" in development|production) ;; *) echo "The variant is development or production, not $variant" >&2; exit 1 ;; esac
sdk="${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK}"
just _prebuild android "$variant"
cd mobile
# The ninja of the default CMake 3.22 fails on the long pnpm paths on Windows. A newer SDK CMake, if installed, wins.
cmake=$({ ls -d "$sdk"/cmake/*/ 2>/dev/null || true; } | sort -V | tail -1)
if [ -n "$cmake" ]; then
  if [ -f android/local.properties ]; then
    grep -v '^cmake\.dir=' android/local.properties > android/local.properties.tmp || true
    mv android/local.properties.tmp android/local.properties
  fi
  echo "cmake.dir=$(echo "${cmake%/}" | tr '\\' '/')" >> android/local.properties
fi
target_arch="$3"
if [ "$target_arch" = "auto" ]; then
  serial=$(adb devices -l | tr -d '\r' | awk -v m="model:$device" '$2=="device" { for (i = 3; i <= NF; i++) if ($i == m) { print $1; exit } }')
  if [ -z "$serial" ]; then
    serial=$(adb devices | tr -d '\r' | awk 'NR>1 && $2=="device" {print $1}')
    if [ "$(echo "$serial" | grep -c . || true)" -ne 1 ]; then serial=""; fi
  fi
  if [ -n "$serial" ]; then
    abi=$(adb -s "$serial" shell getprop ro.product.cpu.abi | tr -d '\r')
    case "$abi" in armeabi-v7a|arm64-v8a|x86|x86_64) target_arch="$abi" ;; *) target_arch="all" ;; esac
  else
    target_arch="all"
  fi
fi
if [ "$target_arch" != "all" ]; then
  IFS=',' read -ra abis <<< "$target_arch"
  for a in "${abis[@]}"; do
    case "$a" in armeabi-v7a|arm64-v8a|x86|x86_64) ;; *) echo "Unknown Android ABI: $a (expected all, auto, armeabi-v7a, arm64-v8a, x86, or x86_64)" >&2; exit 1 ;; esac
  done
  echo "Building Android ABI: $target_arch"
  export ORG_GRADLE_PROJECT_reactNativeArchitectures="$target_arch"
fi
APP_VARIANT="$variant" pnpm exec expo run:android --device "$device" --variant release --no-bundler
