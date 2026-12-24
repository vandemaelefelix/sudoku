#!/usr/bin/env bash
# Builds the XCFramework that the podspec links. Run it before pod install.
set -euo pipefail
export PATH="$HOME/.cargo/bin:$PATH"
here="$(cd "$(dirname "$0")" && pwd)"
crate="$here/../../../../shared/tectonic-generator"
targets=(aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios)
installed="$(rustup target list --installed)"
for target in "${targets[@]}"; do
  grep -qx "$target" <<<"$installed" || { echo "A Rust target is missing. Run: rustup target add ${targets[*]}" >&2; exit 1; }
done
for target in "${targets[@]}"; do
  cargo rustc --lib --locked --release --manifest-path "$crate/Cargo.toml" --target "$target" --crate-type staticlib
done
sim="$crate/target/sim-universal"
mkdir -p "$sim"
lipo -create "$crate"/target/{aarch64-apple-ios-sim,x86_64-apple-ios}/release/libtectonic_generator.a -output "$sim/libtectonic_generator.a"
rm -rf "$here/TectonicGeneratorCore.xcframework"
xcodebuild -create-xcframework \
  -library "$crate/target/aarch64-apple-ios/release/libtectonic_generator.a" \
  -library "$sim/libtectonic_generator.a" \
  -output "$here/TectonicGeneratorCore.xcframework"
