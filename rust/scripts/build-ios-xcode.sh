#!/usr/bin/env bash
# Called from the Xcode build (script phase in modules/rondhe-core/ios/
# RondheCore.podspec). Builds librondhe_ffi.a for the platform and
# architectures Xcode is building right now, into <out-dir>.
#
# Reads Xcode's PLATFORM_NAME (iphoneos / iphonesimulator), ARCHS and
# CONFIGURATION. Needs the Rust iOS targets:
#   rustup target add aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios
set -euo pipefail
cd "$(dirname "$0")/.."

out=${1:?usage: build-ios-xcode.sh <out-dir>}
mkdir -p "$out"

if ! command -v cargo >/dev/null; then
  echo "error: cargo not found. Install Rust with rustup (https://rustup.rs) and the iOS targets: rustup target add aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios" >&2
  exit 1
fi

# Xcode points these at the iOS SDK, which breaks anything cargo builds for
# the host (build scripts, proc macros).
unset SDKROOT LIBRARY_PATH
export IPHONEOS_DEPLOYMENT_TARGET=${IPHONEOS_DEPLOYMENT_TARGET:-16.4}

# Xcode runs this with macOS's bash 3.2, where an empty array trips `set -u`,
# so the profile flag is a plain string.
profile=release
profile_flag=--release
if [ "${CONFIGURATION:-Release}" = "Debug" ]; then
  profile=debug
  profile_flag=
fi

libs=()
for arch in ${ARCHS:-arm64}; do
  case "${PLATFORM_NAME:-iphoneos}:$arch" in
    iphoneos:arm64) target=aarch64-apple-ios ;;
    iphonesimulator:arm64) target=aarch64-apple-ios-sim ;;
    iphonesimulator:x86_64) target=x86_64-apple-ios ;;
    *) echo "error: no Rust target for $PLATFORM_NAME $arch" >&2; exit 1 ;;
  esac
  # Static library only: the app links it, and skipping the cdylib keeps
  # cargo from running the linker inside Xcode's environment.
  # shellcheck disable=SC2086 # empty for debug builds
  cargo rustc --locked -p rondhe-ffi --lib --crate-type staticlib --target "$target" $profile_flag
  libs+=("target/$target/$profile/librondhe_ffi.a")
done

if [ ${#libs[@]} -eq 1 ]; then
  cp "${libs[0]}" "$out/librondhe_ffi.a"
else
  lipo -create "${libs[@]}" -output "$out/librondhe_ffi.a"
fi
echo "Built $out/librondhe_ffi.a for ${PLATFORM_NAME:-iphoneos} (${ARCHS:-arm64}, $profile)"
