#!/usr/bin/env bash
# Builds librondhe_ffi.so for every Android ABI the app ships, laid out as a
# jniLibs folder: <out>/<abi>/librondhe_ffi.so
#
# Needs: the Android NDK (ANDROID_NDK_HOME, or found by cargo-ndk under
# ANDROID_HOME), cargo-ndk, and the Rust Android targets:
#   cargo install cargo-ndk --locked
#   rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android i686-linux-android
#
# usage: build-android.sh <out-dir> [abi...]   (default: all four ABIs)
set -euo pipefail
cd "$(dirname "$0")/.."

out=${1:?usage: build-android.sh <out-dir> [abi...]}
shift
abis=("$@")
[ ${#abis[@]} -eq 0 ] && abis=(arm64-v8a armeabi-v7a x86_64 x86)

# Keep in step with minSdk in react-native/gradle/libs.versions.toml.
min_sdk=24

args=()
for abi in "${abis[@]}"; do args+=(-t "$abi"); done

cargo ndk --platform "$min_sdk" "${args[@]}" -o "$out" build --release --locked -p rondhe-ffi
