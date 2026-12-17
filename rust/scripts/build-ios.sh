#!/usr/bin/env bash
# Builds RondheFFI.xcframework (static library + header + module map) for
# iOS devices and the simulator. Swift imports it as `import RondheFFI`.
#
# Needs macOS with Xcode and the Rust iOS targets:
#   rustup target add aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios
#
# usage: build-ios.sh <out-dir>   -> <out-dir>/RondheFFI.xcframework
set -euo pipefail
cd "$(dirname "$0")/.."

out=${1:?usage: build-ios.sh <out-dir>}
mkdir -p "$out"
out=$(cd "$out" && pwd)

# Keep in step with the iOS deployment target of expo-modules-core.
export IPHONEOS_DEPLOYMENT_TARGET=16.4

for target in aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios; do
  cargo build --release --locked -p rondhe-ffi --target "$target"
done

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Headers plus a module map, so Swift can import the C API as a module.
mkdir -p "$work/include"
cp rondhe-ffi/include/rondhe_ffi.h "$work/include/"
cat > "$work/include/module.modulemap" <<'MAP'
module RondheFFI {
  header "rondhe_ffi.h"
  export *
}
MAP

# One fat library for both simulator architectures.
mkdir -p "$work/sim"
lipo -create \
  target/aarch64-apple-ios-sim/release/librondhe_ffi.a \
  target/x86_64-apple-ios/release/librondhe_ffi.a \
  -output "$work/sim/librondhe_ffi.a"

rm -rf "$out/RondheFFI.xcframework"
xcodebuild -create-xcframework \
  -library target/aarch64-apple-ios/release/librondhe_ffi.a -headers "$work/include" \
  -library "$work/sim/librondhe_ffi.a" -headers "$work/include" \
  -output "$out/RondheFFI.xcframework"

echo "Built $out/RondheFFI.xcframework"
